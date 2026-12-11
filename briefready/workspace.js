(() => {
  "use strict";

  const Store = window.BriefReadyStore;
  const API_BASE_URL = (window.BriefReadyConfig?.API_BASE_URL || "").replace(/\/$/, "");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const viewRoot = document.getElementById("viewRoot");
  const topbarKicker = document.getElementById("topbarKicker");
  const topbarTitle = document.getElementById("topbarTitle");
  const navCountProjects = document.getElementById("navCountProjects");
  const navCountRequests = document.getElementById("navCountRequests");

  const toastBanner = document.getElementById("toastBanner");
  const toastMsg = document.getElementById("toastMsg");
  const toastActions = document.getElementById("toastActions");

  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");

  const intakeModal = document.getElementById("intakeModal");
  const intakeForm = document.getElementById("intakeForm");
  const reqCategory = document.getElementById("reqCategory");

  let projectFilter = "All";
  let projectSearch = "";
  let lastListRoute = "projects";
  let pendingDeleteId = null;
  let pendingClearConfirm = false;
  let analyzingProjectId = null;
  const analysisErrorByProject = {};

  /* =========================================================
     HELPERS
     ========================================================= */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function statusClass(status) {
    switch (status) {
      case "Request Received":
        return "s-received";
      case "Scoping":
        return "s-scoping";
      case "In Progress":
        return "s-progress";
      case "In Review":
        return "s-review";
      case "Completed":
        return "s-completed";
      default:
        return "s-received";
    }
  }

  function renderStatusBadge(status) {
    return `<span class="status-pill ${statusClass(status)}">${escapeHtml(status)}</span>`;
  }

  function showToast(message, options = {}) {
    toastMsg.textContent = message;
    toastBanner.classList.toggle("error", Boolean(options.error));
    toastActions.innerHTML = "";

    if (options.projectId) {
      const openBtn = document.createElement("a");
      openBtn.className = "btn-outline";
      openBtn.href = `#project/${encodeURIComponent(options.projectId)}`;
      openBtn.textContent = "Open Project";
      toastActions.appendChild(openBtn);
    }

    const dismissBtn = document.createElement("button");
    dismissBtn.type = "button";
    dismissBtn.className = "icon-close";
    dismissBtn.setAttribute("aria-label", "Dismiss message");
    dismissBtn.textContent = "✕";
    dismissBtn.addEventListener("click", hideToast);
    toastActions.appendChild(dismissBtn);

    toastBanner.classList.add("visible");
  }

  function hideToast() {
    toastBanner.classList.remove("visible", "error");
  }

  function animateViewEntrance() {
    if (reducedMotion || typeof window.gsap === "undefined") return;
    const targets = viewRoot.querySelectorAll(".kpi-card, .panel, .stage-card, .table-wrap, .request-verbatim");
    if (!targets.length) return;
    window.gsap.fromTo(
      targets,
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, stagger: 0.04, ease: "power2.out", clearProps: "transform" }
    );
  }

  /* =========================================================
     SIDEBAR & MODAL CONTROLS
     ========================================================= */
  function openMobileNav() {
    sidebar.classList.add("open");
    sidebarBackdrop.classList.add("open");
    mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  function closeMobileNav() {
    sidebar.classList.remove("open");
    sidebarBackdrop.classList.remove("open");
    mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  mobileMenuBtn.addEventListener("click", () => {
    if (sidebar.classList.contains("open")) closeMobileNav();
    else openMobileNav();
  });

  sidebarBackdrop.addEventListener("click", closeMobileNav);

  function populateCategories() {
    reqCategory.innerHTML = '<option value="">Select a category…</option>';
    Store.CATEGORIES.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      reqCategory.appendChild(opt);
    });
  }

  function clearFormErrors() {
    ["errClientName", "errTitle", "errCategory", "errOriginal"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = "";
    });
    ["reqClientName", "reqTitle", "reqCategory", "reqOriginal"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.removeAttribute("aria-invalid");
    });
  }

  function openIntakeModal() {
    clearFormErrors();
    intakeModal.classList.add("open");
    closeMobileNav();
    setTimeout(() => document.getElementById("reqClientName").focus(), 40);
  }

  function closeIntakeModal() {
    intakeModal.classList.remove("open");
  }

  document.getElementById("sidebarNewBtn").addEventListener("click", openIntakeModal);
  document.getElementById("topbarNewBtn").addEventListener("click", openIntakeModal);
  document.getElementById("mobileNewBtn").addEventListener("click", openIntakeModal);
  document.getElementById("closeModalBtn").addEventListener("click", closeIntakeModal);
  document.getElementById("cancelModalBtn").addEventListener("click", closeIntakeModal);

  intakeModal.addEventListener("click", (e) => {
    if (e.target === intakeModal) closeIntakeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && intakeModal.classList.contains("open")) {
      closeIntakeModal();
    }
  });

  intakeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    clearFormErrors();

    const clientInput = document.getElementById("reqClientName");
    const titleInput = document.getElementById("reqTitle");
    const catInput = document.getElementById("reqCategory");
    const deadlineInput = document.getElementById("reqDeadline");
    const originalInput = document.getElementById("reqOriginal");
    const contextInput = document.getElementById("reqContext");

    let valid = true;
    let firstInvalid = null;

    const setErr = (input, errId, msg) => {
      valid = false;
      if (!firstInvalid) firstInvalid = input;
      input.setAttribute("aria-invalid", "true");
      document.getElementById(errId).textContent = msg;
    };

    if (!clientInput.value.trim()) {
      setErr(clientInput, "errClientName", "Client name is required.");
    }
    if (!titleInput.value.trim()) {
      setErr(titleInput, "errTitle", "Project title is required.");
    }
    if (!catInput.value.trim()) {
      setErr(catInput, "errCategory", "Please choose a service or project category.");
    }
    if (!originalInput.value.trim()) {
      setErr(originalInput, "errOriginal", "Original project request is required.");
    }

    if (!valid) {
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const created = Store.createProject({
      clientName: clientInput.value,
      title: titleInput.value,
      category: catInput.value,
      expectedDeadline: deadlineInput.value,
      originalRequest: originalInput.value,
      additionalContext: contextInput.value
    });

    intakeForm.reset();
    closeIntakeModal();
    syncSidebarCounts();
    renderCurrentRoute();
    showToast(`Request "${created.title}" saved (${created.id}) with status "Request Received".`, {
      projectId: created.id
    });
  });

  /* =========================================================
     NAVIGATION & ROUTE STATE
     ========================================================= */
  function syncSidebarCounts() {
    const metrics = Store.getMetrics();
    navCountProjects.textContent = String(metrics.total);
    navCountRequests.textContent = String(metrics.pendingRequests);
  }

  function parseRoute() {
    const rawHash = (window.location.hash || "#dashboard").replace(/^#/, "");
    if (rawHash.startsWith("project/")) {
      const id = decodeURIComponent(rawHash.slice("project/".length));
      return { name: "detail", id };
    }
    const validRoutes = ["dashboard", "projects", "requests", "tasks", "settings"];
    return { name: validRoutes.includes(rawHash) ? rawHash : "dashboard" };
  }

  function setActiveNav(routeName) {
    const activeTarget = routeName === "detail" ? lastListRoute : routeName;
    document.querySelectorAll("#sidebarNav .nav-item").forEach((item) => {
      item.classList.toggle("active", item.dataset.route === activeTarget);
    });
  }

  /* =========================================================
     VIEWS
     ========================================================= */
  function renderProjectRowCard(p) {
    return `
      <a class="project-row-card" href="#project/${encodeURIComponent(p.id)}">
        <div class="row-top">
          <span class="row-title">${escapeHtml(p.title)}</span>
          ${renderStatusBadge(p.status)}
        </div>
        <div class="row-meta">
          <span class="row-id">${escapeHtml(p.id)}</span>
          <span>${escapeHtml(p.clientName)}</span>
          <span>${escapeHtml(p.category)}</span>
          <span>Created ${escapeHtml(formatDate(p.createdAt))}</span>
        </div>
      </a>
    `;
  }

  function renderDashboard() {
    topbarKicker.textContent = "OVERVIEW";
    topbarTitle.textContent = "Freelancer Dashboard";
    lastListRoute = "dashboard";

    const metrics = Store.getMetrics();
    const allProjects = Store.listProjects();
    const incoming = allProjects.filter((p) => p.status === "Request Received").slice(0, 5);
    const recent = allProjects.slice(0, 5);

    const kpiHtml = `
      <section class="kpi-grid" aria-label="Workspace summary metrics">
        <article class="kpi-card accent">
          <span class="kpi-label">Total Projects</span>
          <strong class="kpi-value" id="metricTotal">${metrics.total}</strong>
          <span class="kpi-note">All tracked client engagements</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Active Projects</span>
          <strong class="kpi-value" id="metricActive">${metrics.active}</strong>
          <span class="kpi-note">Scoping, In Progress &amp; In Review</span>
        </article>
        <article class="kpi-card accent">
          <span class="kpi-label">Pending Requests</span>
          <strong class="kpi-value" id="metricPending">${metrics.pendingRequests}</strong>
          <span class="kpi-note">Awaiting initial review &amp; scoping</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Completed Projects</span>
          <strong class="kpi-value" id="metricCompleted">${metrics.completed}</strong>
          <span class="kpi-note">Delivered client work</span>
        </article>
      </section>
    `;

    if (allProjects.length === 0) {
      viewRoot.innerHTML = `
        ${kpiHtml}
        <section class="stage-card" aria-label="Empty workspace guide">
          <div>
            <span class="dots-lbl">CLARITY BEFORE WORK</span>
            <h2 class="stage-title">Your workspace is ready for its first client brief</h2>
            <p class="stage-copy">
              Log an incoming client request verbatim to assign a unique project ID, track its status, and prepare it for structured scoping and delivery.
            </p>
          </div>
          <div class="stage-actions">
            <button type="button" class="btn-pill" id="emptyCreateBtn">+ Create Project Request</button>
            <button type="button" class="btn-outline" id="emptyDemoBtn">Load Demo Projects</button>
          </div>
        </section>
      `;

      document.getElementById("emptyCreateBtn").addEventListener("click", openIntakeModal);
      document.getElementById("emptyDemoBtn").addEventListener("click", () => {
        Store.seedDemoProjects();
        syncSidebarCounts();
        renderCurrentRoute();
        showToast("4 sample freelance projects loaded into your workspace.");
      });
      animateViewEntrance();
      return;
    }

    viewRoot.innerHTML = `
      ${kpiHtml}
      <div class="dash-grid">
        <section class="panel" aria-label="Incoming project requests">
          <div class="panel-head">
            <h2 class="panel-title">Incoming Requests</h2>
            <a class="panel-link" href="#requests">View All (${metrics.pendingRequests})</a>
          </div>
          <div class="project-list">
            ${
              incoming.length
                ? incoming.map(renderProjectRowCard).join("")
                : '<div class="empty-inline">No pending requests right now. Create a new request to start intake.</div>'
            }
          </div>
        </section>

        <section class="panel" aria-label="Recent projects">
          <div class="panel-head">
            <h2 class="panel-title">Recent Projects</h2>
            <a class="panel-link" href="#projects">All Projects (${metrics.total})</a>
          </div>
          <div class="project-list">
            ${recent.map(renderProjectRowCard).join("")}
          </div>
        </section>
      </div>
    `;
    animateViewEntrance();
  }

  function renderProjects() {
    topbarKicker.textContent = "PORTFOLIO";
    topbarTitle.textContent = "Projects";
    lastListRoute = "projects";

    const all = Store.listProjects();
    const q = projectSearch.trim().toLowerCase();
    const filtered = all.filter((p) => {
      const statusOk = projectFilter === "All" || p.status === projectFilter;
      const queryOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);
      return statusOk && queryOk;
    });

    const filters = ["All", ...Store.STATUSES];

    viewRoot.innerHTML = `
      <div class="toolbar">
        <div class="filter-pills" role="group" aria-label="Filter projects by status">
          ${filters
            .map(
              (st) => `
            <button type="button" class="filter-chip ${projectFilter === st ? "active" : ""}" data-filter="${escapeHtml(st)}">
              ${escapeHtml(st)}
            </button>
          `
            )
            .join("")}
        </div>
        <input
          type="search"
          class="search-input"
          id="projectSearchInput"
          placeholder="Search client, title, ID…"
          value="${escapeHtml(projectSearch)}"
          aria-label="Search projects"
        />
      </div>

      ${
        all.length === 0
          ? `
        <section class="stage-card">
          <div>
            <span class="dots-lbl">NO PROJECTS YET</span>
            <h2 class="stage-title">Start with an incoming client request</h2>
            <p class="stage-copy">Submitted requests are assigned a unique ID, timestamped, and listed here for full lifecycle tracking.</p>
          </div>
          <div class="stage-actions">
            <button type="button" class="btn-pill" id="projEmptyCreateBtn">+ New Project Request</button>
            <button type="button" class="btn-outline" id="projEmptyDemoBtn">Load Demo Projects</button>
          </div>
        </section>
      `
          : filtered.length === 0
          ? `<div class="panel"><div class="empty-inline">No projects match the current filter or search query.</div></div>`
          : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Client</th>
                <th>Category</th>
                <th>Deadline</th>
                <th>Created</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map(
                  (p) => `
                <tr tabindex="0" data-project-id="${escapeHtml(p.id)}">
                  <td>
                    <div class="td-title">${escapeHtml(p.title)}</div>
                    <div class="td-sub">${escapeHtml(p.id)}</div>
                  </td>
                  <td>${escapeHtml(p.clientName)}</td>
                  <td>${escapeHtml(p.category)}</td>
                  <td>${p.expectedDeadline ? escapeHtml(formatDate(p.expectedDeadline)) : '<span style="color:var(--cream-faint)">Not set</span>'}</td>
                  <td>${escapeHtml(formatDate(p.createdAt))}</td>
                  <td>${renderStatusBadge(p.status)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `
      }
    `;

    viewRoot.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        projectFilter = btn.dataset.filter;
        renderProjects();
      });
    });

    const searchEl = document.getElementById("projectSearchInput");
    if (searchEl) {
      searchEl.addEventListener("input", (e) => {
        projectSearch = e.target.value;
        renderProjects();
        const nextSearch = document.getElementById("projectSearchInput");
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(projectSearch.length, projectSearch.length);
        }
      });
    }

    viewRoot.querySelectorAll("tr[data-project-id]").forEach((row) => {
      const go = () => {
        window.location.hash = `#project/${encodeURIComponent(row.dataset.projectId)}`;
      };
      row.addEventListener("click", go);
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          go();
        }
      });
    });

    const emptyBtn = document.getElementById("projEmptyCreateBtn");
    if (emptyBtn) emptyBtn.addEventListener("click", openIntakeModal);

    const demoBtn = document.getElementById("projEmptyDemoBtn");
    if (demoBtn) {
      demoBtn.addEventListener("click", () => {
        Store.seedDemoProjects();
        syncSidebarCounts();
        renderProjects();
        showToast("4 sample freelance projects loaded.");
      });
    }

    animateViewEntrance();
  }

  function renderRequests() {
    topbarKicker.textContent = "INTAKE QUEUE";
    topbarTitle.textContent = "Incoming Requests";
    lastListRoute = "requests";

    const requests = Store.listProjects().filter((p) => p.status === "Request Received");

    viewRoot.innerHTML = `
      <div class="toolbar">
        <p style="color:var(--cream-muted);font-size:14px;">
          Unstructured client inquiries logged with status <strong>Request Received</strong>. Open any request to inspect the verbatim brief and advance its status.
        </p>
        <button type="button" class="btn-pill" id="reqPageNewBtn">+ Log Client Request</button>
      </div>

      ${
        requests.length === 0
          ? `
        <section class="stage-card">
          <div>
            <span class="dots-lbl">INBOX CLEAR</span>
            <h2 class="stage-title">No pending incoming requests</h2>
            <p class="stage-copy">Capture a new client request verbatim to start tracking requirements, deadlines, and project status.</p>
          </div>
          <div class="stage-actions">
            <button type="button" class="btn-pill" id="reqEmptyNewBtn">+ New Project Request</button>
          </div>
        </section>
      `
          : `
        <div class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Awaiting Scoping (${requests.length})</h2>
            <a class="panel-link" href="#projects">Browse All Projects</a>
          </div>
          <div class="project-list">
            ${requests.map(renderProjectRowCard).join("")}
          </div>
        </div>
      `
      }
    `;

    document.getElementById("reqPageNewBtn").addEventListener("click", openIntakeModal);
    const emptyNew = document.getElementById("reqEmptyNewBtn");
    if (emptyNew) emptyNew.addEventListener("click", openIntakeModal);

    animateViewEntrance();
  }

  function renderProjectDetail(id) {
    topbarKicker.textContent = "PROJECT BRIEF";
    const project = Store.getProject(id);

    if (!project) {
      topbarTitle.textContent = "Project Not Found";
      viewRoot.innerHTML = `
        <section class="panel">
          <h2 class="panel-title">Project record not found</h2>
          <p style="color:var(--cream-muted);">The requested project ID (<code>${escapeHtml(id)}</code>) does not exist in local storage.</p>
          <div>
            <a class="btn-outline" href="#projects">← Return to Projects</a>
          </div>
        </section>
      `;
      return;
    }

    topbarTitle.textContent = project.title;

    const backHref = `#${lastListRoute}`;
    const backLabel =
      lastListRoute === "dashboard"
        ? "Dashboard"
        : lastListRoute === "requests"
        ? "Incoming Requests"
        : "Projects";

    viewRoot.innerHTML = `
      <div class="detail-header">
        <div>
          <a class="back-link" href="${backHref}">← Back to ${backLabel}</a>
          <h2 class="detail-title">${escapeHtml(project.title)}</h2>
          <div class="row-meta" style="margin-top:8px;">
            <span class="row-id">${escapeHtml(project.id)}</span>
            <span>${escapeHtml(project.category)}</span>
            ${renderStatusBadge(project.status)}
          </div>
        </div>
      </div>

      <div class="detail-grid">
        <div style="display:flex;flex-direction:column;gap:20px;">
          <section class="request-verbatim" aria-label="Original client request">
            <span class="dots-lbl">ORIGINAL CLIENT REQUEST (VERBATIM)</span>
            <pre class="request-verbatim-body">${escapeHtml(project.originalRequest)}</pre>
          </section>

          ${
            project.additionalContext && project.additionalContext.trim()
              ? `
            <section class="panel" aria-label="Additional context">
              <div class="panel-head">
                <h3 class="panel-title" style="font-size:20px;">Additional Context</h3>
              </div>
              <p style="white-space:pre-wrap;color:var(--cream-muted);font-size:14.5px;line-height:1.6;">${escapeHtml(project.additionalContext)}</p>
            </section>
          `
              : ""
          }

          <section class="panel" id="scopingPanel" aria-label="Scoping and requirement intelligence">
            ${renderScopingPanelInner(project)}
          </section>
        </div>

        <aside style="display:flex;flex-direction:column;gap:18px;">
          <section class="panel" aria-label="Project status control">
            <div class="panel-head">
              <h3 class="panel-title" style="font-size:20px;">Project Status</h3>
            </div>
            <div class="status-control-row">
              <label class="field-label" for="detailStatusSelect">Update Status</label>
              <select class="select" id="detailStatusSelect">
                ${Store.STATUSES.map(
                  (st) => `<option value="${escapeHtml(st)}" ${project.status === st ? "selected" : ""}>${escapeHtml(st)}</option>`
                ).join("")}
              </select>
              <div class="status-buttons" role="group" aria-label="Quick status actions">
                ${Store.STATUSES.map(
                  (st) => `
                  <button type="button" class="status-btn ${project.status === st ? "active" : ""}" data-status="${escapeHtml(st)}">
                    ${escapeHtml(st)}
                  </button>
                `
                ).join("")}
              </div>
            </div>
          </section>

          <section class="panel" aria-label="Client and record metadata">
            <div class="panel-head">
              <h3 class="panel-title" style="font-size:20px;">Record Metadata</h3>
            </div>
            <div class="meta-list">
              <div class="meta-item">
                <span class="meta-k">Project ID</span>
                <span class="meta-v" style="font-family:monospace;color:var(--sand);">${escapeHtml(project.id)}</span>
              </div>
              <div class="meta-item">
                <span class="meta-k">Client</span>
                <span class="meta-v">${escapeHtml(project.clientName)}</span>
              </div>
              <div class="meta-item">
                <span class="meta-k">Category</span>
                <span class="meta-v">${escapeHtml(project.category)}</span>
              </div>
              <div class="meta-item">
                <span class="meta-k">Expected Deadline</span>
                <span class="meta-v">${project.expectedDeadline ? escapeHtml(formatDate(project.expectedDeadline)) : "Not specified"}</span>
              </div>
              <div class="meta-item">
                <span class="meta-k">Created</span>
                <span class="meta-v">${escapeHtml(formatDateTime(project.createdAt))}</span>
              </div>
              <div class="meta-item">
                <span class="meta-k">Last Updated</span>
                <span class="meta-v">${escapeHtml(formatDateTime(project.updatedAt))}</span>
              </div>
            </div>

            <div class="slat-rule"></div>

            <div id="deleteControl">
              ${
                pendingDeleteId === project.id
                  ? `
                <p style="font-size:13px;color:var(--danger);margin-bottom:10px;">Delete this project permanently from local storage?</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn-outline btn-danger" id="confirmDeleteBtn">Confirm Delete</button>
                  <button type="button" class="btn-outline" id="cancelDeleteBtn">Cancel</button>
                </div>
              `
                  : `<button type="button" class="btn-outline btn-danger" id="askDeleteBtn">Delete Project</button>`
              }
            </div>
          </section>
        </aside>
      </div>
    `;

    const applyStatus = (nextStatus) => {
      if (nextStatus === project.status) return;
      Store.updateProjectStatus(project.id, nextStatus);
      syncSidebarCounts();
      renderProjectDetail(project.id);
      showToast(`Status for "${project.title}" updated to "${nextStatus}".`);
    };

    document.getElementById("detailStatusSelect").addEventListener("change", (e) => {
      applyStatus(e.target.value);
    });

    viewRoot.querySelectorAll("[data-status]").forEach((btn) => {
      btn.addEventListener("click", () => applyStatus(btn.dataset.status));
    });

    const askDel = document.getElementById("askDeleteBtn");
    if (askDel) {
      askDel.addEventListener("click", () => {
        pendingDeleteId = project.id;
        renderProjectDetail(project.id);
      });
    }

    const cancelDel = document.getElementById("cancelDeleteBtn");
    if (cancelDel) {
      cancelDel.addEventListener("click", () => {
        pendingDeleteId = null;
        renderProjectDetail(project.id);
      });
    }

    const confirmDel = document.getElementById("confirmDeleteBtn");
    if (confirmDel) {
      confirmDel.addEventListener("click", () => {
        Store.deleteProject(project.id);
        pendingDeleteId = null;
        syncSidebarCounts();
        window.location.hash = "#projects";
        showToast(`Project "${project.title}" deleted.`);
      });
    }

    wireScopingActions(project.id);
    animateViewEntrance();
  }

  function renderScopingPanelInner(project) {
    const isAnalyzing = analyzingProjectId === project.id;
    const errorMsg = analysisErrorByProject[project.id] || "";
    const analysis = project.analysis || null;

    const actionButton = isAnalyzing
      ? '<button type="button" class="btn-pill" disabled>Analysing Request…</button>'
      : analysis
      ? '<button type="button" class="btn-outline" id="reanalyzeRequestBtn">Re-analyse</button>'
      : '<button type="button" class="btn-pill" id="analyzeRequestBtn">Analyse Request</button>';

    const reqStatusClass = (st) => {
      if (st === "CONFIRMED") return "confirmed";
      if (st === "UNCLEAR") return "unclear";
      return "missing";
    };

    const priorityClass = (pr) => {
      if (pr === "HIGH") return "p-high";
      if (pr === "LOW") return "p-low";
      return "p-medium";
    };

    let bodyHtml = "";

    if (isAnalyzing) {
      bodyHtml += `
        <div class="analysis-loading" role="status" aria-live="polite">
          <span class="analysis-spinner" aria-hidden="true"></span>
          <div>
            <div style="font-weight:600;color:var(--cream);">Analysing client request…</div>
            <div style="font-size:13px;color:var(--cream-muted);">Extracting requirements, verifying verbatim quotes, and preparing clarification questions.</div>
          </div>
        </div>
      `;
    }

    if (errorMsg) {
      bodyHtml += `
        <div class="analysis-error" role="alert">
          <strong>Requirement Analysis Error</strong>
          <span>${escapeHtml(errorMsg)}</span>
        </div>
      `;
    }

    if (analysis) {
      const reqs = Array.isArray(analysis.requirements) ? analysis.requirements : [];
      const questions = Array.isArray(analysis.clarificationQuestions) ? analysis.clarificationQuestions : [];

      bodyHtml += `
        <div class="analysis-meta-row">
          <span>Analyzed ${escapeHtml(formatDateTime(analysis.analyzedAt))}</span>
          <span>Model: ${escapeHtml(analysis.model || "gemini-4-hydrogen")}</span>
        </div>

        <div class="analysis-section">
          <div class="analysis-subhead">
            <span class="dots-lbl">PROJECT SUMMARY</span>
          </div>
          <div class="analysis-summary-box">${escapeHtml(analysis.projectSummary)}</div>
        </div>

        <div class="analysis-section">
          <div class="analysis-subhead">
            <span class="dots-lbl">REQUIREMENT ANALYSIS (${reqs.length})</span>
          </div>
          <div class="req-list">
            ${
              reqs.length
                ? reqs
                    .map((req) => {
                      const st = String(req.status || "UNCLEAR").toUpperCase();
                      const stSlug = reqStatusClass(st);
                      const isMissing = st === "MISSING";
                      const hasVerifiedQuote = !isMissing && req.evidenceVerified && req.evidenceQuote;

                      const verifyBadge = isMissing
                        ? `<span class="verify-badge ${req.evidenceVerified ? "verified" : "unverified"}">${
                            req.evidenceVerified ? "✓ Verified absence" : "! Evidence note"
                          }</span>`
                        : `<span class="verify-badge ${hasVerifiedQuote ? "verified" : "unverified"}">${
                            hasVerifiedQuote ? "✓ Verified quote" : "! Unverified evidence"
                          }</span>`;

                      const evidenceContent = isMissing
                        ? '<span class="evidence-none">Not stated in original request</span>'
                        : hasVerifiedQuote
                        ? `<span class="evidence-quote-text">“${escapeHtml(req.evidenceQuote)}”</span>`
                        : '<span class="evidence-none">No exact verbatim quote matched in original request</span>';

                      return `
                        <article class="req-card req-${stSlug}">
                          <div class="req-card-top">
                            <div class="req-title-group">
                              <span class="req-cat">${escapeHtml(req.category || "OTHER")}</span>
                              <h4 class="req-title">${escapeHtml(req.title)}</h4>
                            </div>
                            <div class="req-badges">
                              <span class="req-status-badge st-${stSlug}">${escapeHtml(st)}</span>
                              ${verifyBadge}
                            </div>
                          </div>
                          <p class="req-desc">${escapeHtml(req.description)}</p>
                          <div class="evidence-box">
                            <span class="evidence-lbl">Original Request Evidence</span>
                            ${evidenceContent}
                          </div>
                          <p class="req-explanation">${escapeHtml(req.explanation)}</p>
                        </article>
                      `;
                    })
                    .join("")
                : '<div class="empty-inline">No requirements extracted.</div>'
            }
          </div>
        </div>

        <div class="analysis-section">
          <div class="analysis-subhead">
            <span class="dots-lbl">CLARIFICATION QUESTIONS (${questions.length})</span>
          </div>
          <div class="question-list">
            ${
              questions.length
                ? questions
                    .map(
                      (q) => `
                  <article class="question-card">
                    <div class="question-top">
                      <span class="priority-pill ${priorityClass(String(q.priority || "MEDIUM").toUpperCase())}">
                        ${escapeHtml(q.priority || "MEDIUM")} PRIORITY
                      </span>
                      <span class="question-related">Related: ${escapeHtml(q.relatedRequirementTitle)}</span>
                    </div>
                    <p class="question-text">${escapeHtml(q.question)}</p>
                    <p class="question-reason">${escapeHtml(q.reason)}</p>
                  </article>
                `
                    )
                    .join("")
                : '<div class="empty-inline">No clarification questions generated.</div>'
            }
          </div>
        </div>

        <div class="analysis-section">
          <div class="analysis-subhead">
            <span class="dots-lbl">ANALYSIS NOTES</span>
          </div>
          <div class="analysis-notes-box">
            ${
              analysis.analysisNotes && analysis.analysisNotes.trim()
                ? escapeHtml(analysis.analysisNotes)
                : "No additional unresolved notes recorded."
            }
          </div>
        </div>
      `;
    } else if (!isAnalyzing) {
      bodyHtml += `
        <p style="color:var(--cream-muted);font-size:14px;line-height:1.6;">
          Run AI requirement intelligence on the original client request to classify <strong>Confirmed</strong>, <strong>Unclear</strong>, and <strong>Missing</strong> scope details, verify exact evidence quotes, and generate prioritised clarification questions.
        </p>
      `;
    }

    return `
      <div class="panel-head">
        <h3 class="panel-title" style="font-size:20px;">Scoping &amp; Task Breakdown</h3>
        <div class="analysis-head-actions">${actionButton}</div>
      </div>
      ${bodyHtml}
    `;
  }

  function wireScopingActions(projectId) {
    const analyzeBtn = document.getElementById("analyzeRequestBtn");
    const reanalyzeBtn = document.getElementById("reanalyzeRequestBtn");

    const trigger = () => {
      const latest = Store.getProject(projectId);
      if (latest) requestRequirementAnalysis(latest);
    };

    if (analyzeBtn) analyzeBtn.addEventListener("click", trigger);
    if (reanalyzeBtn) reanalyzeBtn.addEventListener("click", trigger);
  }

  async function requestRequirementAnalysis(project) {
    if (!project || analyzingProjectId === project.id) return;

    analyzingProjectId = project.id;
    delete analysisErrorByProject[project.id];
    refreshScopingPanelIfViewing(project.id);

    try {
      const response = await fetch(`${API_BASE_URL}/api/ai/requirements/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          projectTitle: project.title,
          serviceCategory: project.category,
          originalRequest: project.originalRequest,
          expectedDeadline: project.expectedDeadline || "",
          additionalContext: project.additionalContext || ""
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const errMessage =
          payload?.message || `Analysis failed with HTTP ${response.status}.`;
        throw new Error(errMessage);
      }

      Store.updateProjectAnalysis(project.id, payload);
      analyzingProjectId = null;
      refreshScopingPanelIfViewing(project.id);
      showToast(`Requirement analysis saved for "${project.title}".`);
    } catch (err) {
      analyzingProjectId = null;
      const isNetworkErr =
        err instanceof TypeError || /Failed to fetch|NetworkError/i.test(err?.message || "");
      analysisErrorByProject[project.id] = isNetworkErr
        ? `Could not reach the BriefReady backend at ${API_BASE_URL || "the configured API origin"}. Ensure the Spring Boot server is running on port 8080.`
        : err?.message || "Unable to complete requirement analysis.";
      refreshScopingPanelIfViewing(project.id);
    }
  }

  function refreshScopingPanelIfViewing(projectId) {
    const route = parseRoute();
    if (route.name !== "detail" || route.id !== projectId) return;
    const panel = document.getElementById("scopingPanel");
    const latest = Store.getProject(projectId);
    if (!panel || !latest) return;
    panel.innerHTML = renderScopingPanelInner(latest);
    wireScopingActions(projectId);
  }

  function renderTasks() {
    topbarKicker.textContent = "EXECUTION";
    topbarTitle.textContent = "Tasks";
    lastListRoute = "tasks";

    const activeProjects = Store.listProjects().filter((p) => Store.ACTIVE_STATUSES.includes(p.status));

    viewRoot.innerHTML = `
      <section class="stage-card" style="margin-bottom:22px;">
        <div>
          <span class="dots-lbl">TASK WORKSPACE — MILESTONE FOUNDATION</span>
          <h2 class="stage-title">Actionable task planning connects here</h2>
          <p class="stage-copy">
            In the upcoming milestone, approved project briefs will break down into actionable tasks scheduled around your weekly capacity. No automated scheduling engine is active yet.
          </p>
        </div>
        <div class="stage-actions">
          <a class="btn-outline" href="#projects">Browse Projects</a>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Active Projects Queued for Task Breakdown (${activeProjects.length})</h2>
        </div>
        <div class="project-list">
          ${
            activeProjects.length
              ? activeProjects.map(renderProjectRowCard).join("")
              : '<div class="empty-inline">No projects currently in Scoping, In Progress, or In Review. Move a received request into Scoping to prepare it here.</div>'
          }
        </div>
      </section>
    `;
    animateViewEntrance();
  }

  function renderSettings() {
    topbarKicker.textContent = "PREFERENCES";
    topbarTitle.textContent = "Settings";
    lastListRoute = "settings";

    const settings = Store.getSettings();
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    viewRoot.innerHTML = `
      <div class="dash-grid">
        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Studio &amp; Capacity</h2>
          </div>
          <form id="settingsForm" class="form-grid" style="grid-template-columns:1fr;">
            <div class="field">
              <label class="field-label" for="setStudioName">Workspace / Studio Name</label>
              <input class="input" id="setStudioName" type="text" value="${escapeHtml(settings.studioName)}" />
            </div>

            <div class="field">
              <label class="field-label" for="setHours">Weekly Working Capacity (Hours)</label>
              <input class="input" id="setHours" type="number" min="1" max="100" value="${escapeHtml(settings.weeklyCapacityHours)}" />
            </div>

            <div class="field">
              <label class="field-label" for="setCurrency">Default Currency</label>
              <select class="select" id="setCurrency">
                ${["USD", "EUR", "GBP", "INR", "CAD", "AUD"]
                  .map((c) => `<option value="${c}" ${settings.currency === c ? "selected" : ""}>${c}</option>`)
                  .join("")}
              </select>
            </div>

            <div class="field">
              <span class="field-label">Working Days</span>
              <div class="filter-pills" style="margin-top:4px;">
                ${days
                  .map((day) => {
                    const checked = settings.workingDays.includes(day);
                    return `
                      <label class="filter-chip ${checked ? "active" : ""}" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                        <input type="checkbox" name="workingDays" value="${day}" ${checked ? "checked" : ""} style="display:none;" />
                        <span>${day}</span>
                      </label>
                    `;
                  })
                  .join("")}
              </div>
            </div>

            <div class="form-actions" style="justify-content:flex-start;">
              <button type="submit" class="btn-pill">Save Preferences</button>
            </div>
          </form>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">Local Data &amp; API Readiness</h2>
          </div>
          <p style="color:var(--cream-muted);font-size:14px;">
            Projects and non-sensitive workspace preferences are persisted in browser <code>localStorage</code> via <code>BriefReadyStore</code> (<code>storage.js</code>), structured for direct replacement by Spring Boot REST endpoints in later milestones.
          </p>
          <div class="slat-rule"></div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;">
            <button type="button" class="btn-outline" id="settingsDemoBtn">Load Demo Projects</button>
            ${
              pendingClearConfirm
                ? `
              <button type="button" class="btn-outline btn-danger" id="confirmClearBtn">Confirm Clear All Data</button>
              <button type="button" class="btn-outline" id="cancelClearBtn">Cancel</button>
            `
                : `<button type="button" class="btn-outline btn-danger" id="askClearBtn">Clear Workspace Data</button>`
            }
          </div>
        </section>
      </div>
    `;

    viewRoot.querySelectorAll('input[name="workingDays"]').forEach((cb) => {
      cb.addEventListener("change", () => {
        cb.closest("label").classList.toggle("active", cb.checked);
      });
    });

    document.getElementById("settingsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const checkedDays = Array.from(viewRoot.querySelectorAll('input[name="workingDays"]:checked')).map(
        (el) => el.value
      );
      Store.saveSettings({
        studioName: document.getElementById("setStudioName").value,
        weeklyCapacityHours: document.getElementById("setHours").value,
        currency: document.getElementById("setCurrency").value,
        workingDays: checkedDays
      });
      showToast("Workspace preferences saved.");
    });

    document.getElementById("settingsDemoBtn").addEventListener("click", () => {
      const existing = Store.listProjects();
      if (existing.length > 0) {
        showToast("Demo data is only loaded when your workspace has no existing projects.", { error: true });
        return;
      }
      Store.seedDemoProjects();
      syncSidebarCounts();
      showToast("4 sample freelance projects loaded.");
    });

    const askClear = document.getElementById("askClearBtn");
    if (askClear) {
      askClear.addEventListener("click", () => {
        pendingClearConfirm = true;
        renderSettings();
      });
    }

    const cancelClear = document.getElementById("cancelClearBtn");
    if (cancelClear) {
      cancelClear.addEventListener("click", () => {
        pendingClearConfirm = false;
        renderSettings();
      });
    }

    const confirmClear = document.getElementById("confirmClearBtn");
    if (confirmClear) {
      confirmClear.addEventListener("click", () => {
        Store.clearWorkspaceData();
        pendingClearConfirm = false;
        syncSidebarCounts();
        renderSettings();
        showToast("All workspace data cleared from local storage.");
      });
    }

    animateViewEntrance();
  }

  /* =========================================================
     ROUTER DISPATCH
     ========================================================= */
  function renderCurrentRoute() {
    const route = parseRoute();
    setActiveNav(route.name);
    closeMobileNav();

    switch (route.name) {
      case "dashboard":
        renderDashboard();
        break;
      case "projects":
        renderProjects();
        break;
      case "requests":
        renderRequests();
        break;
      case "tasks":
        renderTasks();
        break;
      case "settings":
        renderSettings();
        break;
      case "detail":
        renderProjectDetail(route.id);
        break;
      default:
        renderDashboard();
    }
  }

  window.addEventListener("hashchange", () => {
    pendingDeleteId = null;
    pendingClearConfirm = false;
    renderCurrentRoute();
  });

  populateCategories();
  syncSidebarCounts();
  renderCurrentRoute();
})();
