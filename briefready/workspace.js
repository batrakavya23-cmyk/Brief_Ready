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
  const navCountTasks = document.getElementById("navCountTasks");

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
  let editingReqId = null;
  let showManualReqForm = false;
  let generatingTasksProjectId = null;
  const taskPlanErrorByProject = {};
  let taskFilterProject = "ALL";
  let taskFilterStatus = "ALL";
  let taskFilterPriority = "ALL";
  let editingTaskKey = null;
  let editingSubtaskKey = null;
  let pendingBlockedCompleteKey = null;
  let generatingSchedule = false;
  let scheduleError = "";
  let settingsBlockedDatesDraft = null;
  let intakeSessionHasDraft = false;
  let intakeSessionStartedLogged = false;
  let analyzingFeedbackProjectId = null;
  const feedbackErrorByProject = {};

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

  function getIntakeFieldCompletionMap() {
    const val = (id) => Boolean(String(document.getElementById(id)?.value || "").trim());
    return {
      clientName: val("reqClientName"),
      title: val("reqTitle"),
      category: val("reqCategory"),
      expectedDeadline: val("reqDeadline"),
      originalRequest: val("reqOriginal"),
      additionalContext: val("reqContext")
    };
  }

  function hasAnyIntakeDraftValue() {
    const m = getIntakeFieldCompletionMap();
    return Object.values(m).some(Boolean);
  }

  function syncIntakeConsentControl() {
    const cb = document.getElementById("intakeAnalyticsConsent");
    if (cb) {
      cb.checked = Boolean(Store.getSettings().intakeAnalyticsConsent);
    }
  }

  function openIntakeModal() {
    clearFormErrors();
    syncIntakeConsentControl();
    intakeModal.classList.add("open");
    closeMobileNav();

    if (intakeSessionHasDraft) {
      Store.recordIntakeEvent("resumed");
    } else {
      const res = Store.recordIntakeEvent("started");
      intakeSessionStartedLogged = Boolean(res?.recorded);
    }

    setTimeout(() => document.getElementById("reqClientName").focus(), 40);
  }

  function closeIntakeModal(submitted = false) {
    if (!submitted && intakeModal.classList.contains("open")) {
      const fields = getIntakeFieldCompletionMap();
      intakeSessionHasDraft = Object.values(fields).some(Boolean);
      Store.recordIntakeEvent("abandoned", { fields });
      if (parseRoute().name === "dashboard") {
        renderDashboard();
      }
    }
    intakeModal.classList.remove("open");
  }

  document.getElementById("sidebarNewBtn").addEventListener("click", openIntakeModal);
  document.getElementById("topbarNewBtn").addEventListener("click", openIntakeModal);
  document.getElementById("mobileNewBtn").addEventListener("click", openIntakeModal);
  document.getElementById("closeModalBtn").addEventListener("click", () => closeIntakeModal(false));
  document.getElementById("cancelModalBtn").addEventListener("click", () => closeIntakeModal(false));

  const intakeConsentCheckbox = document.getElementById("intakeAnalyticsConsent");
  if (intakeConsentCheckbox) {
    intakeConsentCheckbox.addEventListener("change", () => {
      Store.setIntakeAnalyticsConsent(intakeConsentCheckbox.checked);
      if (intakeConsentCheckbox.checked && intakeModal.classList.contains("open") && !intakeSessionStartedLogged) {
        const res = Store.recordIntakeEvent("started");
        intakeSessionStartedLogged = Boolean(res?.recorded);
      }
      const routeName = parseRoute().name;
      if (routeName === "dashboard" || routeName === "settings") {
        renderCurrentRoute();
      }
    });
  }

  ["reqClientName", "reqTitle", "reqCategory", "reqDeadline", "reqOriginal", "reqContext"].forEach((fid) => {
    const el = document.getElementById(fid);
    if (!el) return;
    const evt = fid === "reqCategory" || fid === "reqDeadline" ? "change" : "input";
    el.addEventListener(evt, () => {
      intakeSessionHasDraft = hasAnyIntakeDraftValue();
    });
  });

  intakeModal.addEventListener("click", (e) => {
    if (e.target === intakeModal) closeIntakeModal(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && intakeModal.classList.contains("open")) {
      closeIntakeModal(false);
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

    const fieldCompletionSnapshot = getIntakeFieldCompletionMap();
    const created = Store.createProject({
      clientName: clientInput.value,
      title: titleInput.value,
      category: catInput.value,
      expectedDeadline: deadlineInput.value,
      originalRequest: originalInput.value,
      additionalContext: contextInput.value
    });

    Store.recordIntakeEvent("submitted", {
      category: catInput.value,
      fields: fieldCompletionSnapshot
    });
    intakeSessionHasDraft = false;
    intakeSessionStartedLogged = false;
    intakeForm.reset();
    syncIntakeConsentControl();
    closeIntakeModal(true);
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
    if (navCountTasks) {
      const totalTasks = Store.listAllTasks().reduce(
        (sum, group) => sum + group.taskPlan.tasks.length,
        0
      );
      navCountTasks.textContent = String(totalTasks);
    }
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
  function renderProgressBar(prog, labelPrefix = "") {
    if (!prog || !prog.hasTasks) return "";
    const pct = prog.percentComplete;
    const prefix = labelPrefix ? `${labelPrefix}: ` : "";
    return `
      <div class="progress-wrap">
        <div class="progress-meta">
          <span>${escapeHtml(prefix)}${prog.completedTasks}/${prog.totalTasks} tasks completed</span>
          <strong>${pct}%</strong>
        </div>
        <div class="progress-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill ${pct === 100 ? "done" : ""}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }

  function getPhaseProgressLabel(allTasks, phaseId) {
    const phaseTasks = (allTasks || []).filter((t) => t.phaseId === phaseId);
    const done = phaseTasks.filter((t) => t.status === "COMPLETED").length;
    const pct = phaseTasks.length ? Math.round((done / phaseTasks.length) * 100) : 0;
    return `${done}/${phaseTasks.length} completed (${pct}%)`;
  }

  function formatScheduleDate(dateStr, includeWeekday = false) {
    if (!dateStr) return "—";
    const d = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString(undefined, {
      ...(includeWeekday ? { weekday: "short" } : {}),
      month: "short",
      day: "numeric"
    });
  }

  function getScheduleViewState() {
    const snap = Store.getScheduleResult();
    if (!snap || !snap.response) {
      return { hasResponse: false, isStale: false, savedAt: "", response: null };
    }
    return {
      hasResponse: true,
      isStale: Boolean(snap.isStale),
      savedAt: snap.savedAt || "",
      response: snap.response
    };
  }

  function findProjectSchedule(scheduleResponse, projectId) {
    if (!scheduleResponse || !Array.isArray(scheduleResponse.projectSummaries)) return null;
    return scheduleResponse.projectSummaries.find((p) => p.projectId === projectId) || null;
  }

  function findTaskSchedule(scheduleResponse, projectId, taskId) {
    if (!scheduleResponse || !Array.isArray(scheduleResponse.taskSchedules)) return null;
    return (
      scheduleResponse.taskSchedules.find((t) => t.projectId === projectId && t.taskId === taskId) || null
    );
  }

  function deadlineStatusMeta(status) {
    switch (status) {
      case "ON_TRACK":
        return { label: "ON TRACK", cls: "ts-completed" };
      case "AT_RISK":
        return { label: "AT RISK", cls: "ts-in-progress" };
      case "OVERDUE":
        return { label: "OVERDUE", cls: "ts-blocked" };
      case "COMPLETED":
        return { label: "COMPLETED", cls: "ts-completed" };
      default:
        return { label: "NO DEADLINE", cls: "ts-not-started" };
    }
  }

  function renderDeadlineStatusBadge(status) {
    const meta = deadlineStatusMeta(status);
    return `<span class="task-status-pill ${meta.cls}">${escapeHtml(meta.label)}</span>`;
  }

  function renderTaskScheduleDetails(taskSched) {
    if (!taskSched) return "";
    if (!taskSched.schedulable) {
      return `
        <div class="dep-blocked-banner" role="alert">
          <strong>Unschedulable Task</strong>
          <span>${escapeHtml(taskSched.unschedulableReason || "Task could not be scheduled due to circular dependencies.")}</span>
        </div>
      `;
    }
    const allocs = Array.isArray(taskSched.dailyAllocations) ? taskSched.dailyAllocations : [];
    const allocSummary = allocs
      .map((a) => `${formatScheduleDate(a.date, true)}: ${a.hours}h`)
      .join(" • ");
    const rangeLabel =
      taskSched.scheduledStart === taskSched.scheduledEnd
        ? formatScheduleDate(taskSched.scheduledStart, true)
        : `${formatScheduleDate(taskSched.scheduledStart, true)} → ${formatScheduleDate(taskSched.scheduledEnd, true)}`;

    return `
      <div class="schedule-alloc-line">
        <strong style="color:var(--sand);font-weight:600;">Schedule #${escapeHtml(taskSched.executionOrder)}:</strong>
        ${escapeHtml(rangeLabel)}
        ${allocSummary ? ` — ${escapeHtml(allocSummary)}` : ""}
        ${taskSched.scheduleReason ? ` <span style="color:var(--cream-faint);">(${escapeHtml(taskSched.scheduleReason)})</span>` : ""}
      </div>
    `;
  }

  function renderDetailScheduleMetaInner(project) {
    const prog = Store.getProjectProgress(project);
    const schedState = getScheduleViewState();

    if (!prog.hasTasks) {
      return `
        <span class="meta-k">Schedule &amp; Deadline Risk</span>
        <span class="meta-v" style="color:var(--cream-faint);">No tasks generated yet</span>
      `;
    }

    if (!schedState.hasResponse) {
      return `
        <span class="meta-k">Remaining Effort &amp; Schedule</span>
        <div class="meta-v">
          <div>${escapeHtml(prog.remainingHours)}h remaining</div>
          <div style="font-size:12.5px;color:var(--cream-faint);margin-top:3px;">Not scheduled yet — generate in <a href="#tasks" style="color:var(--ember);text-decoration:underline;">Tasks</a></div>
        </div>
      `;
    }

    if (schedState.isStale) {
      return `
        <span class="meta-k">Remaining Effort &amp; Schedule</span>
        <div class="meta-v">
          <div>${escapeHtml(prog.remainingHours)}h remaining</div>
          <div style="font-size:12.5px;color:var(--ember);margin-top:3px;">Schedule outdated after edits — regenerate in <a href="#tasks" style="color:var(--ember);text-decoration:underline;">Tasks</a></div>
        </div>
      `;
    }

    const projSched = findProjectSchedule(schedState.response, project.id);
    if (!projSched) {
      return `
        <span class="meta-k">Remaining Effort &amp; Schedule</span>
        <span class="meta-v">${escapeHtml(prog.remainingHours)}h remaining • Re-sync schedule in Tasks</span>
      `;
    }

    const projectedRange = projSched.projectedEnd
      ? projSched.projectedStart === projSched.projectedEnd
        ? formatScheduleDate(projSched.projectedEnd, true)
        : `${formatScheduleDate(projSched.projectedStart)} → ${formatScheduleDate(projSched.projectedEnd)}`
      : "Unscheduled";

    return `
      <span class="meta-k">Remaining Effort &amp; Schedule</span>
      <div class="meta-v" style="display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <span>${escapeHtml(projSched.remainingHours)}h left</span>
          ${renderDeadlineStatusBadge(projSched.deadlineStatus)}
        </div>
        ${projSched.projectedEnd ? `<div style="font-size:13px;color:var(--cream);">Projected Finish: ${escapeHtml(projectedRange)}</div>` : ""}
        <div style="font-size:12.5px;color:var(--cream-muted);line-height:1.45;">${escapeHtml(projSched.deadlineMessage)}</div>
      </div>
    `;
  }

  async function generateWorkspaceSchedule(onUpdated) {
    if (generatingSchedule) return;

    generatingSchedule = true;
    scheduleError = "";
    if (typeof onUpdated === "function") onUpdated();

    try {
      const requestPayload = Store.buildScheduleRequestPayload();
      const response = await fetch(`${API_BASE_URL}/api/schedule/plan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(requestPayload)
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message || `Schedule generation failed with HTTP ${response.status}.`);
      }

      Store.saveScheduleResult(payload, requestPayload.planningStartDate);
      generatingSchedule = false;
      if (typeof onUpdated === "function") onUpdated();
      showToast(`Workload schedule updated (${payload.scheduledTaskCount} scheduled task(s)).`);
    } catch (err) {
      generatingSchedule = false;
      const isNetworkErr =
        err instanceof TypeError || /Failed to fetch|NetworkError/i.test(err?.message || "");
      scheduleError = isNetworkErr
        ? `Could not reach the BriefReady scheduling backend at ${API_BASE_URL || "the configured API origin"}. Ensure the Spring Boot server is running on port 8080.`
        : err?.message || "Unable to generate workload schedule.";
      if (typeof onUpdated === "function") onUpdated();
      showToast(scheduleError, { error: true });
    }
  }

  function renderProjectRowCard(p) {
    const prog = Store.getProjectProgress(p);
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
        ${prog.hasTasks ? renderProgressBar(prog) : ""}
      </a>
    `;
  }

  function renderDashboardInsightsGrid() {
    const fbSummary = Store.getFeedbackGrowthSummary();
    const behaviour = Store.getIntakeBehaviourInsights();
    const a = behaviour.analytics;
    const prefs = behaviour.preferences;

    return `
      <div class="dash-grid" style="margin-top:20px;">
        <section class="panel" aria-label="Feedback and marketing growth">
          <div class="panel-head">
            <h2 class="panel-title">Feedback &amp; Growth</h2>
            <a class="panel-link" href="#projects">Completed (${fbSummary.completedCount})</a>
          </div>
          <div class="meta-list">
            <div class="meta-item">
              <span class="meta-k">Feedback &amp; Rating</span>
              <span class="meta-v">${
                fbSummary.feedbackCount
                  ? `${fbSummary.feedbackCount} response(s) • Avg ${fbSummary.averageRating} / 5★`
                  : "No client feedback recorded on completed projects yet."
              }</span>
            </div>
            <div class="meta-item">
              <span class="meta-k">Marketing Content Review</span>
              <span class="meta-v">${
                fbSummary.totalAssets
                  ? `${fbSummary.reviewedAssets}/${fbSummary.totalAssets} AI drafts reviewed • ${fbSummary.readyTestimonials} public testimonial(s) consented`
                  : "Analyse feedback inside a Completed project brief to draft LinkedIn, social, portfolio &amp; case study copy."
              }</span>
            </div>
          </div>
          ${
            fbSummary.topImprovements.length
              ? `
            <div style="display:flex;flex-direction:column;gap:8px;">
              <span class="dots-lbl">TOP PROCESS IMPROVEMENTS</span>
              ${fbSummary.topImprovements
                .map(
                  (imp) => `
                <a class="req-card" href="#project/${encodeURIComponent(imp.projectId)}" style="text-decoration:none;">
                  <div class="row-top">
                    <span class="req-title">${escapeHtml(imp.title)}</span>
                    <span class="priority-pill ${imp.priority === "HIGH" ? "p-high" : imp.priority === "LOW" ? "p-low" : "p-medium"}">${escapeHtml(imp.priority)}</span>
                  </div>
                  <p class="req-desc">${escapeHtml(imp.action)}</p>
                  <span class="row-id">${escapeHtml(imp.projectTitle)}</span>
                </a>
              `
                )
                .join("")}
            </div>
          `
              : ""
          }
        </section>

        <section class="panel" aria-label="Client behaviour and preference intelligence">
          <div class="panel-head">
            <div>
              <h2 class="panel-title">Client Behaviour &amp; Preferences</h2>
            </div>
            <span class="scope-status-pill ${behaviour.consentEnabled ? "sc-approved" : "sc-pending"}">${
              behaviour.consentEnabled ? "CONSENT ACTIVE" : "OPTED OUT"
            }</span>
          </div>
          <p style="font-size:13px;color:var(--cream-muted);line-height:1.5;">
            ${
              behaviour.consentEnabled
                ? "Privacy-safe analytics active: tracks aggregate step completion, skipped fields, drop-offs, and resumptions only (no names or text logged)."
                : "Intake behaviour analytics is currently disabled. Clients or workspace admins can opt in inside Settings or the New Request form."
            }
          </p>
          <div class="meta-list">
            <div class="meta-item">
              <span class="meta-k">Intake Funnel</span>
              <span class="meta-v">${a.startedCount} started • ${a.submittedCount} submitted • ${a.resumedCount} resumed • ${a.abandonedCount} abandoned</span>
              ${
                behaviour.totalSessions > 0
                  ? `
                <div class="progress-wrap" style="margin-top:6px;">
                  <div class="progress-meta">
                    <span>Submission Rate (${behaviour.completionRate}%)</span>
                    <strong>${behaviour.abandonmentRate}% drop-off</strong>
                  </div>
                  <div class="progress-bar">
                    <div class="progress-fill" style="width:${behaviour.completionRate}%"></div>
                  </div>
                </div>
              `
                  : ""
              }
            </div>
            <div class="meta-item">
              <span class="meta-k">Explicit Service Preferences</span>
              <span class="meta-v">${
                prefs.projectCount
                  ? `${prefs.topCategories
                      .slice(0, 3)
                      .map((c) => `${c.category} (${c.count})`)
                      .join(" • ")} — ${prefs.explicitDeadlineRate}% specify deadline, ${prefs.additionalContextRate}% add context`
                  : "Log or load projects to observe explicit category and timeline patterns."
              }</span>
            </div>
          </div>
          ${
            behaviour.frictionSuggestions.length
              ? `
            <div style="display:flex;flex-direction:column;gap:8px;">
              <span class="dots-lbl">DETECTED FORM FRICTION &amp; SUGGESTIONS</span>
              ${behaviour.frictionSuggestions
                .map(
                  (f) => `
                <div class="scope-warning" role="status">
                  <strong>${escapeHtml(f.title)}</strong>
                  <span>${escapeHtml(f.detail)}</span>
                </div>
              `
                )
                .join("")}
            </div>
          `
              : ""
          }
          <div>
            <a class="panel-link" href="#settings">Manage Privacy &amp; Analytics Consent →</a>
          </div>
        </section>
      </div>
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
      const behaviour = Store.getIntakeBehaviourInsights();
      const showBehaviourOnEmpty =
        behaviour.consentEnabled || behaviour.analytics.startedCount > 0 || behaviour.analytics.abandonedCount > 0;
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
        ${showBehaviourOnEmpty ? renderDashboardInsightsGrid() : ""}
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
      ${renderDashboardInsightsGrid()}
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
                <th>Progress</th>
                <th>Created</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((p) => {
                  const prog = Store.getProjectProgress(p);
                  return `
                <tr tabindex="0" data-project-id="${escapeHtml(p.id)}">
                  <td>
                    <div class="td-title">${escapeHtml(p.title)}</div>
                    <div class="td-sub">${escapeHtml(p.id)}</div>
                  </td>
                  <td>${escapeHtml(p.clientName)}</td>
                  <td>${escapeHtml(p.category)}</td>
                  <td>${p.expectedDeadline ? escapeHtml(formatDate(p.expectedDeadline)) : '<span style="color:var(--cream-faint)">Not set</span>'}</td>
                  <td style="min-width:155px;">${prog.hasTasks ? renderProgressBar(prog) : '<span style="color:var(--cream-faint)">No tasks</span>'}</td>
                  <td>${escapeHtml(formatDate(p.createdAt))}</td>
                  <td>${renderStatusBadge(p.status)}</td>
                </tr>
              `;
                })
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

          <section class="panel" id="scopeReviewPanel" aria-label="Review and approve project scope">
            ${renderScopeReviewPanelInner(project)}
          </section>

          <section class="panel" id="taskPlanPanel" aria-label="Task decomposition and execution plan">
            ${renderTaskPlanPanelInner(project)}
          </section>

          <section class="panel" id="feedbackMarketingPanel" aria-label="Client feedback and marketing intelligence">
            ${renderFeedbackMarketingPanelInner(project)}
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
              <div class="meta-item" id="detailProgressMeta">
                ${(() => {
                  const prog = Store.getProjectProgress(project);
                  return `<span class="meta-k">Task Progress</span>
                    <div class="meta-v">${
                      prog.hasTasks
                        ? renderProgressBar(prog)
                        : '<span style="color:var(--cream-faint);">No tasks generated yet</span>'
                    }</div>`;
                })()}
              </div>
              <div class="meta-item" id="detailScheduleMeta">
                ${renderDetailScheduleMetaInner(project)}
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
    wireScopeReviewActions(project.id);
    wireTaskPlanActions(project.id);
    wireFeedbackMarketingActions(project.id);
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
    const latest = Store.getProject(projectId);
    if (!latest) return;

    const panel = document.getElementById("scopingPanel");
    if (panel) {
      panel.innerHTML = renderScopingPanelInner(latest);
      wireScopingActions(projectId);
    }
    refreshScopeReviewAndTasksPanels(projectId);
  }

  function refreshScopeReviewAndTasksPanels(projectId) {
    const route = parseRoute();
    if (route.name !== "detail" || route.id !== projectId) return;
    const latest = Store.getProject(projectId);
    if (!latest) return;

    const reviewPanel = document.getElementById("scopeReviewPanel");
    if (reviewPanel) {
      reviewPanel.innerHTML = renderScopeReviewPanelInner(latest);
      wireScopeReviewActions(projectId);
    }

    const taskPanel = document.getElementById("taskPlanPanel");
    if (taskPanel) {
      taskPanel.innerHTML = renderTaskPlanPanelInner(latest);
      wireTaskPlanActions(projectId);
    }

    const detailProgressMeta = document.getElementById("detailProgressMeta");
    if (detailProgressMeta) {
      const prog = Store.getProjectProgress(latest);
      detailProgressMeta.innerHTML = `<span class="meta-k">Task Progress</span>
        <div class="meta-v">${
          prog.hasTasks
            ? renderProgressBar(prog)
            : '<span style="color:var(--cream-faint);">No tasks generated yet</span>'
        }</div>`;
    }

    const detailScheduleMeta = document.getElementById("detailScheduleMeta");
    if (detailScheduleMeta) {
      detailScheduleMeta.innerHTML = renderDetailScheduleMetaInner(latest);
    }
  }

  function scopeStatusMeta(status) {
    switch (status) {
      case "APPROVED":
        return { label: "APPROVED", cls: "sc-approved" };
      case "READY_FOR_APPROVAL":
        return { label: "READY FOR APPROVAL", cls: "sc-ready" };
      case "NEEDS_CLARIFICATION":
        return { label: "NEEDS CLARIFICATION", cls: "sc-clarify" };
      default:
        return { label: "ANALYSIS PENDING", cls: "sc-pending" };
    }
  }

  function renderScopeReviewPanelInner(project) {
    const sr = project.scopeReview || {
      status: "ANALYSIS_PENDING",
      scopeVersion: 0,
      workingRequirements: [],
      clarificationNotes: "",
      approvedSnapshot: null,
      invalidatedReason: ""
    };
    const reqs = Array.isArray(sr.workingRequirements) ? sr.workingRequirements : [];
    const stMeta = scopeStatusMeta(sr.status);
    const pendingHintHtml =
      !project.analysis && reqs.length === 0
        ? `<p style="color:var(--cream-muted);font-size:14px;line-height:1.6;">
            Run <strong>Analyse Request</strong> above to extract requirements with Gemini, or add confirmed scope requirements manually below.
          </p>`
        : "";

    const confirmedCount = reqs.filter((r) => r.status === "CONFIRMED").length;
    const unclearCount = reqs.filter((r) => r.status === "UNCLEAR").length;
    const missingCount = reqs.filter((r) => r.status === "MISSING").length;
    const unresolvedCount = unclearCount + missingCount;
    const settings = Store.getSettings();

    const invalidationHtml = sr.invalidatedReason
      ? `
        <div class="scope-warning danger" role="alert">
          <strong>Previous Approval Invalidated</strong>
          <span>${escapeHtml(sr.invalidatedReason)}</span>
        </div>
      `
      : "";

    const unresolvedHtml =
      unresolvedCount > 0
        ? `
        <div class="scope-warning" role="status">
          <strong>Unresolved Scope Items (${unresolvedCount})</strong>
          <span>
            ${unclearCount} Unclear and ${missingCount} Missing requirement(s) remain. Clarify or confirm them below, or explicitly acknowledge them before approving.
          </span>
        </div>
      `
        : "";

    const reqCardsHtml = reqs.length
      ? reqs
          .map((req) => {
            const st = String(req.status || "UNCLEAR").toUpperCase();
            const slug = st === "CONFIRMED" ? "confirmed" : st === "UNCLEAR" ? "unclear" : "missing";
            const isEditing = editingReqId === req.requirementId;

            if (isEditing) {
              return `
                <form class="scope-edit-form" data-edit-req-form="${escapeHtml(req.requirementId)}">
                  <div class="row-top">
                    <span class="row-id">${escapeHtml(req.requirementId)} — Editing Requirement</span>
                    <span class="source-tag">${escapeHtml(req.source || "AI")}</span>
                  </div>
                  <div class="form-grid">
                    <div class="field">
                      <label class="field-label">Title</label>
                      <input class="input" name="title" type="text" value="${escapeHtml(req.title)}" required />
                    </div>
                    <div class="field">
                      <label class="field-label">Category</label>
                      <select class="select" name="category">
                        ${Store.REQUIREMENT_CATEGORIES.map(
                          (c) => `<option value="${c}" ${req.category === c ? "selected" : ""}>${c}</option>`
                        ).join("")}
                      </select>
                    </div>
                    <div class="field">
                      <label class="field-label">Classification</label>
                      <select class="select" name="status">
                        ${Store.REQUIREMENT_STATUSES.map(
                          (s) => `<option value="${s}" ${req.status === s ? "selected" : ""}>${s}</option>`
                        ).join("")}
                      </select>
                    </div>
                    <div class="field">
                      <label class="field-label">Evidence Phrase (optional)</label>
                      <input class="input" name="evidenceQuote" type="text" value="${escapeHtml(req.evidenceQuote || "")}" placeholder="Exact phrase from original request" />
                    </div>
                    <div class="field full">
                      <label class="field-label">Description</label>
                      <textarea class="textarea" name="description" style="min-height:80px;" required>${escapeHtml(req.description)}</textarea>
                    </div>
                    <div class="field full">
                      <label class="field-label">Explanation</label>
                      <input class="input" name="explanation" type="text" value="${escapeHtml(req.explanation || "")}" />
                    </div>
                    <div class="field full">
                      <label class="field-label">Clarification Answer / Scope Note</label>
                      <textarea class="textarea" name="clarificationAnswer" style="min-height:70px;" placeholder="Record client clarification or confirmed scope decision…">${escapeHtml(req.clarificationAnswer || "")}</textarea>
                    </div>
                  </div>
                  <div class="scope-actions-row">
                    <button type="submit" class="btn-pill btn-xs">Save Requirement</button>
                    <button type="button" class="btn-outline btn-xs" data-cancel-edit-req>Cancel</button>
                  </div>
                </form>
              `;
            }

            const evidenceLine =
              st === "MISSING" && !req.evidenceQuote
                ? '<span class="evidence-none">Not stated in original request</span>'
                : req.evidenceQuote
                ? `<span class="evidence-quote-text">“${escapeHtml(req.evidenceQuote)}”</span>`
                : '<span class="evidence-none">No direct quote attached</span>';

            return `
              <article class="req-card req-${slug}" data-scope-req-id="${escapeHtml(req.requirementId)}">
                <div class="req-card-top">
                  <div class="req-title-group">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="row-id">${escapeHtml(req.requirementId)}</span>
                      <span class="req-cat">${escapeHtml(req.category || "OTHER")}</span>
                      <span class="source-tag">${escapeHtml(req.source || "AI")}</span>
                    </div>
                    <h4 class="req-title">${escapeHtml(req.title)}</h4>
                  </div>
                  <div class="req-badges">
                    <span class="req-status-badge st-${slug}">${escapeHtml(st)}</span>
                  </div>
                </div>
                <p class="req-desc">${escapeHtml(req.description)}</p>
                <div class="evidence-box">
                  <span class="evidence-lbl">Evidence Phrase</span>
                  ${evidenceLine}
                </div>
                ${
                  req.explanation
                    ? `<p class="req-explanation">${escapeHtml(req.explanation)}</p>`
                    : ""
                }
                ${
                  req.clarificationAnswer
                    ? `<div class="clarification-answer-box"><strong>Clarification:</strong> ${escapeHtml(req.clarificationAnswer)}</div>`
                    : ""
                }
                <div class="scope-actions-row">
                  <button type="button" class="btn-outline btn-xs" data-edit-req="${escapeHtml(req.requirementId)}">Edit</button>
                  ${
                    st !== "CONFIRMED"
                      ? `<button type="button" class="btn-pill btn-xs" data-confirm-req="${escapeHtml(req.requirementId)}">Confirm</button>`
                      : ""
                  }
                  <button type="button" class="btn-outline btn-danger btn-xs" data-remove-req="${escapeHtml(req.requirementId)}">Remove</button>
                </div>
              </article>
            `;
          })
          .join("")
      : '<div class="empty-inline">No requirements in working scope. Add a confirmed requirement below.</div>';

    const manualFormHtml = showManualReqForm
      ? `
        <form class="manual-req-box" id="manualReqForm">
          <span class="dots-lbl">ADD CONFIRMED REQUIREMENT</span>
          <div class="form-grid">
            <div class="field">
              <label class="field-label" for="manualReqTitle">Title <span class="req">*</span></label>
              <input class="input" id="manualReqTitle" name="title" type="text" placeholder="e.g. Target delivery date confirmed" required />
            </div>
            <div class="field">
              <label class="field-label" for="manualReqCategory">Category</label>
              <select class="select" id="manualReqCategory" name="category">
                ${Store.REQUIREMENT_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}
              </select>
            </div>
            <div class="field full">
              <label class="field-label" for="manualReqDesc">Description <span class="req">*</span></label>
              <textarea class="textarea" id="manualReqDesc" name="description" style="min-height:76px;" placeholder="Describe the agreed deliverable, constraint, or clarification…" required></textarea>
            </div>
            <div class="field full">
              <label class="field-label" for="manualReqAnswer">Clarification Note (optional)</label>
              <input class="input" id="manualReqAnswer" name="clarificationAnswer" type="text" placeholder="e.g. Confirmed via follow-up call on Dec 12" />
            </div>
          </div>
          <div class="scope-actions-row">
            <button type="submit" class="btn-pill btn-xs">Add to Scope</button>
            <button type="button" class="btn-outline btn-xs" id="cancelManualReqBtn">Cancel</button>
          </div>
        </form>
      `
      : `<div><button type="button" class="btn-outline btn-xs" id="openManualReqBtn">+ Add Confirmed Requirement</button></div>`;

    const approvalSectionHtml =
      sr.status === "APPROVED" && sr.approvedSnapshot
        ? `
        <div class="snapshot-banner" role="status">
          <strong>Scope Approved — Version v${sr.approvedSnapshot.scopeVersion}</strong>
          <span>
            Approved by <strong>${escapeHtml(sr.approvedSnapshot.approvedBy)}</strong> on ${escapeHtml(formatDateTime(sr.approvedSnapshot.approvedAt))} (Internal freelancer scope approval — not client sign-off).
          </span>
          <span style="font-size:12.5px;color:var(--cream-muted);">
            Immutable snapshot locked with ${sr.approvedSnapshot.requirements.length} requirement(s). Editing any requirement or clarification note above invalidates this approval.
          </span>
        </div>
      `
        : `
        <div class="approval-box">
          <div class="analysis-subhead">
            <span class="dots-lbl">FREELANCER SCOPE APPROVAL</span>
            <span style="font-size:12.5px;color:var(--cream-muted);">${confirmedCount} Confirmed • ${unresolvedCount} Unresolved</span>
          </div>
          <div class="field">
            <label class="field-label" for="approverNameInput">Approved By (Freelancer)</label>
            <input class="input" id="approverNameInput" type="text" value="${escapeHtml(settings.studioName || "Freelancer")}" />
          </div>
          ${
            unresolvedCount > 0
              ? `
            <label class="ack-check">
              <input type="checkbox" id="ackUnresolvedCheck" />
              <span>I acknowledge that ${unresolvedCount} unresolved requirement(s) remain and approve this scope for planning (missing items will remain flagged, not silently marked confirmed).</span>
            </label>
          `
              : ""
          }
          <div class="scope-actions-row">
            <button type="button" class="btn-pill" id="approveScopeBtn" ${confirmedCount === 0 ? "disabled" : ""}>
              Approve Project Scope
            </button>
            ${
              confirmedCount === 0
                ? '<span style="font-size:12.5px;color:var(--danger);">At least one CONFIRMED requirement is needed before approval.</span>'
                : ""
            }
          </div>
        </div>
      `;

    return `
      <div class="panel-head">
        <div>
          <h3 class="panel-title" style="font-size:20px;">Review Project Scope</h3>
          <span style="font-size:12.5px;color:var(--cream-faint);">
            ${sr.scopeVersion > 0 ? `Scope v${sr.scopeVersion} • ` : ""}Original client request &amp; raw AI analysis remain untouched
          </span>
        </div>
        <span class="scope-status-pill ${stMeta.cls}">${stMeta.label}</span>
      </div>

      ${pendingHintHtml}
      ${invalidationHtml}
      ${unresolvedHtml}

      <div class="req-list">${reqCardsHtml}</div>
      ${manualFormHtml}

      <div class="field">
        <label class="field-label" for="scopeClarificationNotes">Scope Clarification Notes</label>
        <textarea class="textarea" id="scopeClarificationNotes" style="min-height:80px;" placeholder="Record client answers, agreed trade-offs, or scope boundaries…">${escapeHtml(sr.clarificationNotes || "")}</textarea>
        <div class="scope-actions-row">
          <button type="button" class="btn-outline btn-xs" id="saveClarificationNotesBtn">Save Clarification Notes</button>
        </div>
      </div>

      ${approvalSectionHtml}
    `;
  }

  function wireScopeReviewActions(projectId) {
    const panel = document.getElementById("scopeReviewPanel");
    if (!panel) return;

    panel.querySelectorAll("[data-edit-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingReqId = btn.dataset.editReq;
        refreshScopeReviewAndTasksPanels(projectId);
      });
    });

    panel.querySelectorAll("[data-cancel-edit-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingReqId = null;
        refreshScopeReviewAndTasksPanels(projectId);
      });
    });

    panel.querySelectorAll("[data-edit-req-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const reqId = form.dataset.editReqForm;
        const fd = new FormData(form);
        const title = String(fd.get("title") || "").trim();
        const description = String(fd.get("description") || "").trim();
        if (!title || !description) return;

        const before = Store.getProject(projectId);
        const wasApproved = before?.scopeReview?.status === "APPROVED";

        Store.updateRequirement(projectId, reqId, {
          title,
          category: fd.get("category"),
          status: fd.get("status"),
          evidenceQuote: fd.get("evidenceQuote"),
          explanation: fd.get("explanation"),
          description,
          clarificationAnswer: fd.get("clarificationAnswer")
        });
        editingReqId = null;
        refreshScopeReviewAndTasksPanels(projectId);
        showToast(
          wasApproved
            ? "Requirement updated. Previous scope approval was invalidated — re-approve when ready."
            : `Updated requirement ${reqId}.`
        );
      });
    });

    panel.querySelectorAll("[data-confirm-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const reqId = btn.dataset.confirmReq;
        const before = Store.getProject(projectId);
        const wasApproved = before?.scopeReview?.status === "APPROVED";
        Store.updateRequirement(projectId, reqId, { status: "CONFIRMED" });
        refreshScopeReviewAndTasksPanels(projectId);
        showToast(
          wasApproved
            ? "Requirement confirmed. Re-approval required after scope change."
            : `Marked ${reqId} as CONFIRMED.`
        );
      });
    });

    panel.querySelectorAll("[data-remove-req]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const reqId = btn.dataset.removeReq;
        const before = Store.getProject(projectId);
        const wasApproved = before?.scopeReview?.status === "APPROVED";
        Store.removeRequirement(projectId, reqId);
        if (editingReqId === reqId) editingReqId = null;
        refreshScopeReviewAndTasksPanels(projectId);
        showToast(
          wasApproved
            ? `Removed ${reqId}. Previous approval invalidated.`
            : `Removed ${reqId} from working scope.`
        );
      });
    });

    const openManual = document.getElementById("openManualReqBtn");
    if (openManual) {
      openManual.addEventListener("click", () => {
        showManualReqForm = true;
        refreshScopeReviewAndTasksPanels(projectId);
      });
    }

    const cancelManual = document.getElementById("cancelManualReqBtn");
    if (cancelManual) {
      cancelManual.addEventListener("click", () => {
        showManualReqForm = false;
        refreshScopeReviewAndTasksPanels(projectId);
      });
    }

    const manualForm = document.getElementById("manualReqForm");
    if (manualForm) {
      manualForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(manualForm);
        const title = String(fd.get("title") || "").trim();
        const description = String(fd.get("description") || "").trim();
        if (!title || !description) return;

        Store.addManualRequirement(projectId, {
          title,
          category: fd.get("category"),
          description,
          clarificationAnswer: fd.get("clarificationAnswer"),
          status: "CONFIRMED"
        });
        showManualReqForm = false;
        refreshScopeReviewAndTasksPanels(projectId);
        showToast(`Added confirmed requirement "${title}" to project scope.`);
      });
    }

    const saveNotesBtn = document.getElementById("saveClarificationNotesBtn");
    if (saveNotesBtn) {
      saveNotesBtn.addEventListener("click", () => {
        const notesEl = document.getElementById("scopeClarificationNotes");
        Store.updateClarificationNotes(projectId, notesEl ? notesEl.value : "");
        refreshScopeReviewAndTasksPanels(projectId);
        showToast("Scope clarification notes saved.");
      });
    }

    const approveBtn = document.getElementById("approveScopeBtn");
    if (approveBtn) {
      approveBtn.addEventListener("click", () => {
        const approverEl = document.getElementById("approverNameInput");
        const ackEl = document.getElementById("ackUnresolvedCheck");
        try {
          const updated = Store.approveProjectScope(projectId, {
            approvedBy: approverEl ? approverEl.value : "",
            acknowledgeUnresolved: ackEl ? ackEl.checked : true
          });
          refreshScopeReviewAndTasksPanels(projectId);
          showToast(
            `Scope v${updated.scopeReview.scopeVersion} approved. Task decomposition is now unlocked.`
          );
        } catch (err) {
          showToast(err.message || "Could not approve project scope.", { error: true });
        }
      });
    }
  }

  function renderTaskPlanPanelInner(project) {
    const sr = project.scopeReview || { status: "ANALYSIS_PENDING" };
    const isApproved = sr.status === "APPROVED" && Boolean(sr.approvedSnapshot);
    const isGenerating = generatingTasksProjectId === project.id;
    const errMsg = taskPlanErrorByProject[project.id] || "";
    const plan = project.taskPlan || null;

    let actionBtnHtml = "";
    if (isGenerating) {
      actionBtnHtml = '<button type="button" class="btn-pill" disabled>Generating Task Plan…</button>';
    } else if (!isApproved) {
      actionBtnHtml = '<button type="button" class="btn-pill" disabled title="Approve project scope first">Generate Task Plan</button>';
    } else if (plan) {
      actionBtnHtml = '<button type="button" class="btn-outline" id="regenerateTaskPlanBtn">Regenerate Task Plan</button>';
    } else {
      actionBtnHtml = '<button type="button" class="btn-pill" id="generateTaskPlanBtn">Generate Task Plan</button>';
    }

    let bodyHtml = "";

    if (isGenerating) {
      bodyHtml += `
        <div class="analysis-loading" role="status" aria-live="polite">
          <span class="analysis-spinner" aria-hidden="true"></span>
          <div>
            <div style="font-weight:600;color:var(--cream);">Generating task decomposition…</div>
            <div style="font-size:13px;color:var(--cream-muted);">Breaking down approved requirements into phases, tasks, dependencies, and suggested hour estimates.</div>
          </div>
        </div>
      `;
    }

    if (errMsg) {
      bodyHtml += `
        <div class="analysis-error" role="alert">
          <strong>Task Plan Generation Error</strong>
          <span>${escapeHtml(errMsg)}</span>
        </div>
      `;
    }

    if (!isApproved && !plan && !isGenerating) {
      bodyHtml += `
        <p style="color:var(--cream-muted);font-size:14px;line-height:1.6;">
          Task decomposition stays locked until the project scope is explicitly approved above. Once approved, click <strong>Generate Task Plan</strong> to build phases and actionable tasks.
        </p>
      `;
    }

    if (plan) {
      const phases = Array.isArray(plan.phases) ? plan.phases : [];
      const tasks = Array.isArray(plan.tasks) ? plan.tasks : [];
      const notes = Array.isArray(plan.planningNotes) ? plan.planningNotes : [];

      if (plan.outdated) {
        bodyHtml += `
          <div class="scope-warning danger" role="alert">
            <strong>Outdated Task Plan (Generated for Scope v${escapeHtml(plan.scopeVersion)})</strong>
            <span>Scope has changed since this plan was generated. Re-approve scope and click Regenerate Task Plan to align tasks.</span>
          </div>
        `;
      }

      bodyHtml += `
        <div class="analysis-meta-row">
          <span>Scope v${escapeHtml(plan.scopeVersion)}</span>
          <span>Generated ${escapeHtml(formatDateTime(plan.generatedAt))}</span>
          <span>Model: ${escapeHtml(plan.model || "gemini-4-hydrogen")}</span>
          <span>Hour estimates are AI-generated suggestions</span>
        </div>

        <div class="analysis-summary-box">${escapeHtml(plan.planSummary)}</div>
        ${renderProgressBar(Store.getProjectProgress(project), "Overall Project Progress")}
        ${(() => {
          const schedState = getScheduleViewState();
          if (!schedState.hasResponse) return "";
          if (schedState.isStale) {
            return `
              <div class="scope-warning" role="status">
                <strong>Schedule Outdated</strong>
                <span>Task estimates, statuses, deadlines, or studio availability changed. Regenerate your workload schedule in <a href="#tasks" style="color:var(--ember);text-decoration:underline;">Tasks</a> to refresh projected dates.</span>
              </div>
            `;
          }
          const projSched = findProjectSchedule(schedState.response, project.id);
          const projWarnings = (schedState.response.warnings || []).filter(
            (w) => w.projectId === project.id || w.code === "WEEK_OVERLOADED"
          );
          if (!projSched && !projWarnings.length) return "";
          const riskDanger =
            projSched && (projSched.deadlineStatus === "OVERDUE" || projSched.unscheduledTaskCount > 0);
          return `
            ${
              projSched && (projSched.deadlineStatus === "OVERDUE" || projSched.deadlineStatus === "AT_RISK")
                ? `
              <div class="scope-warning ${riskDanger ? "danger" : ""}" role="alert">
                <strong>Deadline Scheduling Alert (${escapeHtml(projSched.deadlineStatus.replace("_", " "))})</strong>
                <span>${escapeHtml(projSched.deadlineMessage)}</span>
              </div>
            `
                : ""
            }
            ${projWarnings
              .filter((w) => w.code !== "DEADLINE_MISSED" && w.code !== "DEADLINE_AT_RISK")
              .map(
                (w) => `
              <div class="scope-warning ${w.severity === "ERROR" ? "danger" : ""}" role="status">
                <strong>${escapeHtml(w.code.replaceAll("_", " "))}</strong>
                <span>${escapeHtml(w.message)}</span>
              </div>
            `
              )
              .join("")}
          `;
        })()}

        ${
          notes.length
            ? `
          <div class="analysis-notes-box">
            <strong class="lbl" style="display:block;color:var(--ember);margin-bottom:6px;">Planning Notes &amp; Open Dependencies</strong>
            <ul class="criteria-list">
              ${notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
            </ul>
          </div>
        `
            : ""
        }

        <div style="display:flex;flex-direction:column;gap:14px;">
          ${phases
            .map((phase) => {
              const phaseTasks = tasks.filter((t) => t.phaseId === phase.phaseId);
              return `
                <div class="phase-group">
                  <div class="phase-head">
                    <h4 class="phase-name">${escapeHtml(phase.phaseName)}</h4>
                    <span class="row-id">${escapeHtml(phase.phaseId)} • ${escapeHtml(getPhaseProgressLabel(tasks, phase.phaseId))}</span>
                  </div>
                  <p class="phase-desc">${escapeHtml(phase.description)}</p>
                  ${phaseTasks
                    .map((t) => renderDetailTaskPreviewCard(project, t))
                    .join("")}
                </div>
              `;
            })
            .join("")}
          ${(() => {
            const knownPhaseIds = new Set(phases.map((ph) => ph.phaseId));
            const unmapped = tasks.filter((t) => !knownPhaseIds.has(t.phaseId));
            if (!unmapped.length) return "";
            return `
              <div class="phase-group">
                <div class="phase-head">
                  <h4 class="phase-name">Additional Tasks</h4>
                  <span class="row-id">UNMAPPED • ${unmapped.length} task(s)</span>
                </div>
                ${unmapped.map((t) => renderDetailTaskPreviewCard(project, t)).join("")}
              </div>
            `;
          })()}
        </div>

        <div>
          <a class="btn-pill" href="#tasks">Manage &amp; Edit in Tasks →</a>
        </div>
      `;
    }

    return `
      <div class="panel-head">
        <h3 class="panel-title" style="font-size:20px;">Task Plan &amp; Execution</h3>
        <div class="analysis-head-actions">${actionBtnHtml}</div>
      </div>
      ${bodyHtml}
    `;
  }

  function formatTaskStatus(status) {
    return String(status || "NOT_STARTED").replaceAll("_", " ");
  }

  function taskStatusSlug(status) {
    return String(status || "NOT_STARTED").toLowerCase().replaceAll("_", "-");
  }

  function availableTaskStatuses(task) {
    const base = [...Store.TASK_STATUSES];
    if (task && task.status === "BLOCKED" && !base.includes("BLOCKED")) {
      base.push("BLOCKED");
    }
    return base;
  }

  function renderDependencyBlock(project, task) {
    const depState = Store.resolveTaskDependencies(project, task);
    if (task.status !== "COMPLETED" && depState.isBlocked) {
      const listText = depState.blockingTasks
        .map((b) => `${b.taskId} — ${b.title} (${formatTaskStatus(b.status)})`)
        .join("; ");
      return `
        <div class="dep-blocked-banner" role="status">
          <strong>Blocked by incomplete dependencies (${depState.blockingTasks.length}/${depState.totalDependencies})</strong>
          <span>Waiting on: ${escapeHtml(listText)}</span>
        </div>
      `;
    }
    if (depState.totalDependencies > 0 && !depState.isBlocked) {
      return `
        <div style="font-size:12.5px;color:var(--success);">
          ✓ All dependencies completed (${depState.completedDependencies}/${depState.totalDependencies})
        </div>
      `;
    }
    return "";
  }

  function renderSubtasksSection(project, task, interactive) {
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const doneCount = subtasks.filter((s) => s.completed).length;

    const listHtml = subtasks.length
      ? `<div class="subtask-list">
          ${subtasks
            .map((sub) => {
              const sKey = `${project.id}::${task.taskId}::${sub.subtaskId}`;
              if (interactive && editingSubtaskKey === sKey) {
                return `
                  <form class="subtask-inline-edit" data-subtask-edit-form data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}" data-subtask-id="${escapeHtml(sub.subtaskId)}">
                    <input class="input subtask-input" name="subtaskTitle" type="text" value="${escapeHtml(sub.title)}" required />
                    <button type="submit" class="btn-pill btn-xs">Save</button>
                    <button type="button" class="btn-outline btn-xs" data-cancel-subtask-edit>Cancel</button>
                  </form>
                `;
              }
              return `
                <div class="subtask-row">
                  <label class="subtask-check-label">
                    <input type="checkbox" ${sub.completed ? "checked" : ""} data-toggle-subtask data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}" data-subtask-id="${escapeHtml(sub.subtaskId)}" />
                    <span class="subtask-title ${sub.completed ? "done" : ""}">${escapeHtml(sub.title)}</span>
                  </label>
                  ${
                    interactive
                      ? `<div class="subtask-row-actions">
                          <button type="button" class="btn-outline btn-xs" data-edit-subtask data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}" data-subtask-id="${escapeHtml(sub.subtaskId)}">Edit</button>
                          <button type="button" class="btn-outline btn-danger btn-xs" data-remove-subtask data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}" data-subtask-id="${escapeHtml(sub.subtaskId)}" aria-label="Remove subtask ${escapeHtml(sub.title)}">✕</button>
                        </div>`
                      : ""
                  }
                </div>
              `;
            })
            .join("")}
        </div>`
      : '<div style="font-size:12.5px;color:var(--cream-faint);">No subtasks yet.</div>';

    const addFormHtml = interactive
      ? `<form class="subtask-add-form" data-add-subtask-form data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}">
          <input class="input subtask-input" name="subtaskTitle" type="text" placeholder="Add subtask step…" aria-label="New subtask for ${escapeHtml(task.title)}" />
          <button type="submit" class="btn-outline btn-xs">+ Subtask</button>
        </form>`
      : "";

    return `
      <div class="subtask-block">
        <div class="subtask-head">
          <span>Subtasks</span>
          <span>${doneCount}/${subtasks.length} completed</span>
        </div>
        ${listHtml}
        ${addFormHtml}
      </div>
    `;
  }

  function renderDetailTaskPreviewCard(project, task) {
    const prioCls = task.priority === "HIGH" ? "p-high" : task.priority === "LOW" ? "p-low" : "p-medium";
    const statusSlug = taskStatusSlug(task.status);
    const depState = Store.resolveTaskDependencies(project, task);
    const isDepBlocked = task.status !== "COMPLETED" && depState.isBlocked;
    const schedState = getScheduleViewState();
    const taskSched =
      schedState.hasResponse && !schedState.isStale
        ? findTaskSchedule(schedState.response, project.id, task.taskId)
        : null;

    return `
      <article class="task-card ${isDepBlocked ? "is-dep-blocked" : ""}">
        <div class="task-card-top">
          <div>
            <span class="task-id-pill">${escapeHtml(task.taskId)}</span>
            <h5 class="req-title">${escapeHtml(task.title)}</h5>
          </div>
          <div class="task-meta-pills">
            <span class="priority-pill ${prioCls}">${escapeHtml(task.priority)}</span>
            <span class="hours-pill">Est. ${escapeHtml(task.estimatedHours)}h (AI suggestion)</span>
            ${
              taskSched && taskSched.schedulable
                ? `<span class="hours-pill">${escapeHtml(
                    taskSched.scheduledStart === taskSched.scheduledEnd
                      ? formatScheduleDate(taskSched.scheduledStart)
                      : `${formatScheduleDate(taskSched.scheduledStart)} → ${formatScheduleDate(taskSched.scheduledEnd)}`
                  )}</span>`
                : ""
            }
            <span class="task-status-pill ts-${statusSlug}">${escapeHtml(formatTaskStatus(task.status))}</span>
            ${isDepBlocked ? '<span class="task-status-pill ts-blocked">Blocked by Deps</span>' : ""}
          </div>
        </div>
        <p class="req-desc">${escapeHtml(task.description)}</p>
        <div class="row-meta" style="font-size:12.5px;">
          <span>Scope: ${(task.relatedRequirementIds || []).map(escapeHtml).join(", ") || "—"}</span>
          <span>Depends on: ${(task.dependencies || []).length ? task.dependencies.map(escapeHtml).join(", ") : "None"}</span>
        </div>
        ${renderTaskScheduleDetails(taskSched)}
        ${renderDependencyBlock(project, task)}
        ${renderSubtasksSection(project, task, false)}
        ${
          (task.acceptanceCriteria || []).length
            ? `
          <div>
            <span class="evidence-lbl" style="font-family:var(--label);font-size:9.5px;letter-spacing:0.06em;text-transform:uppercase;color:var(--cream-faint);">Acceptance Criteria</span>
            <ul class="criteria-list">
              ${task.acceptanceCriteria.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
            </ul>
          </div>
        `
            : ""
        }
      </article>
    `;
  }

  function wireTaskPlanActions(projectId) {
    const genBtn = document.getElementById("generateTaskPlanBtn");
    const regenBtn = document.getElementById("regenerateTaskPlanBtn");
    const trigger = () => {
      const latest = Store.getProject(projectId);
      if (latest) generateTaskPlanForProject(latest);
    };
    if (genBtn) genBtn.addEventListener("click", trigger);
    if (regenBtn) regenBtn.addEventListener("click", trigger);

    const taskPanel = document.getElementById("taskPlanPanel");
    if (taskPanel) {
      wireTaskCardInteractions(taskPanel, () => {
        refreshScopeReviewAndTasksPanels(projectId);
      });
    }
  }

  async function generateTaskPlanForProject(project) {
    if (!project || generatingTasksProjectId === project.id) return;

    const sr = project.scopeReview || {};
    const snap = sr.approvedSnapshot;
    if (sr.status !== "APPROVED" || !snap) {
      taskPlanErrorByProject[project.id] = "Approve the project scope before generating a task plan.";
      refreshScopeReviewAndTasksPanels(project.id);
      return;
    }

    generatingTasksProjectId = project.id;
    delete taskPlanErrorByProject[project.id];
    refreshScopeReviewAndTasksPanels(project.id);

    try {
      const currentDigest = Store.getCurrentScopeDigest(project);
      const response = await fetch(`${API_BASE_URL}/api/ai/task-plan/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          projectId: project.id,
          projectTitle: project.title,
          serviceCategory: project.category,
          scopeApprovalStatus: sr.status,
          approvedScopeVersion: snap.scopeVersion,
          approvedAt: snap.approvedAt,
          approvedBy: snap.approvedBy,
          approvedSnapshotDigest: snap.digest,
          currentScopeDigest: currentDigest,
          scopeModifiedSinceApproval: snap.digest !== currentDigest,
          approvedRequirements: snap.requirements,
          expectedDeadline: project.expectedDeadline || "",
          clarificationNotes: snap.clarificationNotes || "",
          additionalContext: project.additionalContext || ""
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message || `Task generation failed with HTTP ${response.status}.`);
      }

      Store.saveTaskPlan(project.id, payload);
      generatingTasksProjectId = null;
      syncSidebarCounts();
      refreshScopeReviewAndTasksPanels(project.id);
      showToast(`Task plan generated (${payload.tasks?.length || 0} tasks) and added to Tasks.`);
    } catch (err) {
      generatingTasksProjectId = null;
      const isNetworkErr =
        err instanceof TypeError || /Failed to fetch|NetworkError/i.test(err?.message || "");
      taskPlanErrorByProject[project.id] = isNetworkErr
        ? `Could not reach the BriefReady backend at ${API_BASE_URL || "the configured API origin"}. Ensure the Spring Boot server is running on port 8080.`
        : err?.message || "Unable to generate task plan.";
      refreshScopeReviewAndTasksPanels(project.id);
    }
  }

  /* =========================================================
     LAYER 4 — CLIENT FEEDBACK & MARKETING INTELLIGENCE
     ========================================================= */
  function renderFeedbackMarketingPanelInner(project) {
    const isCompleted = project.status === "Completed";
    const fb = project.feedbackRecord || null;
    const analysis = project.feedbackAnalysis || null;
    const review = project.marketingReview || null;
    const isAnalyzing = analyzingFeedbackProjectId === project.id;
    const errMsg = feedbackErrorByProject[project.id] || "";

    let actionBtnHtml = "";
    if (isCompleted && fb && fb.feedbackText) {
      if (isAnalyzing) {
        actionBtnHtml = '<button type="button" class="btn-pill" disabled>Analysing Feedback…</button>';
      } else if (analysis) {
        actionBtnHtml = '<button type="button" class="btn-outline" id="reanalyzeFeedbackBtn">Re-analyse Feedback</button>';
      } else {
        actionBtnHtml = '<button type="button" class="btn-pill" id="analyzeFeedbackBtn">Analyse Feedback</button>';
      }
    }

    if (!isCompleted) {
      return `
        <div class="panel-head">
          <h3 class="panel-title" style="font-size:20px;">Client Feedback &amp; Marketing Intelligence</h3>
        </div>
        <p style="color:var(--cream-muted);font-size:14px;line-height:1.6;">
          Feedback collection and AI marketing draft generation unlock once this project reaches <strong>Completed</strong> status. Update Project Status to record client ratings, written feedback, and testimonial consent.
        </p>
      `;
    }

    const currentRating = fb?.rating || 5;
    const currentText = fb?.feedbackText || "";
    const hasPublicConsent = Boolean(fb?.publicTestimonialConsent);

    let bodyHtml = `
      <form id="clientFeedbackForm" class="scope-edit-form" style="margin-bottom:4px;">
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="fbRatingSelect">Client Rating (1–5) <span class="req">*</span></label>
            <select class="select" id="fbRatingSelect" name="rating">
              ${[5, 4, 3, 2, 1]
                .map(
                  (r) => `<option value="${r}" ${currentRating === r ? "selected" : ""}>${r} / 5 ${"★".repeat(r)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <span class="field-label">Public Testimonial Permission</span>
            <label class="ack-check" for="fbPublicConsent" style="margin-top:6px;">
              <input type="checkbox" id="fbPublicConsent" ${hasPublicConsent ? "checked" : ""} />
              <span>Client gave explicit consent to publish testimonials publicly</span>
            </label>
          </div>
          <div class="field full">
            <label class="field-label" for="fbFeedbackText">Client Written Feedback <span class="req">*</span></label>
            <textarea class="textarea" id="fbFeedbackText" name="feedbackText" style="min-height:90px;" placeholder="Paste or record the client's post-delivery review verbatim…" required>${escapeHtml(currentText)}</textarea>
          </div>
        </div>
        <div class="scope-actions-row">
          <button type="submit" class="btn-pill btn-xs">${fb ? "Update Saved Feedback" : "Save Client Feedback"}</button>
          ${fb ? `<span class="row-id">Last saved ${escapeHtml(formatDateTime(fb.updatedAt))}</span>` : ""}
        </div>
      </form>
    `;

    if (isAnalyzing) {
      bodyHtml += `
        <div class="analysis-loading" role="status" aria-live="polite">
          <span class="analysis-spinner" aria-hidden="true"></span>
          <div>
            <div style="font-weight:600;color:var(--cream);">Analysing client feedback with Gemini…</div>
            <div style="font-size:13px;color:var(--cream-muted);">Extracting themes, workflow improvements, and grounded marketing drafts.</div>
          </div>
        </div>
      `;
    }

    if (errMsg) {
      bodyHtml += `
        <div class="analysis-error" role="alert">
          <strong>Feedback Intelligence Error</strong>
          <span>${escapeHtml(errMsg)}</span>
        </div>
      `;
    }

    if (analysis) {
      const themes = Array.isArray(analysis.themes) ? analysis.themes : [];
      const suggestions = Array.isArray(analysis.improvementSuggestions) ? analysis.improvementSuggestions : [];
      const drafts = review?.drafts || analysis.marketingDrafts || {};
      const reviewedMap = review?.reviewed || {};

      const assetDefs = [
        { key: "linkedin", field: "linkedinPost", label: "LinkedIn Post", hint: "Reflection & value story grounded in approved deliverables" },
        { key: "social", field: "socialCaption", label: "Social Caption", hint: "Short-form announcement copy" },
        { key: "portfolio", field: "portfolioDescription", label: "Portfolio Description", hint: "Case summary for your freelancer portfolio" },
        { key: "caseStudy", field: "caseStudySummary", label: "Case Study Summary", hint: "Challenge → Solution → Outcome grounded in scope" },
        { key: "testimonial", field: "testimonialQuote", label: "Client Testimonial", hint: "Requires BOTH explicit client public consent AND freelancer review", isTestimonial: true }
      ];

      bodyHtml += `
        <div class="analysis-meta-row">
          <span>Model: ${escapeHtml(analysis.model || "gemini-4-hydrogen")}</span>
          <span>Analysed ${escapeHtml(formatDateTime(analysis.analyzedAt))}</span>
          <span>Rating: ${escapeHtml(analysis.rating)} / 5★</span>
          <span>AI-generated drafts — review before publishing</span>
        </div>

        <div class="analysis-summary-box">${escapeHtml(analysis.feedbackSummary)}</div>

        <div>
          <span class="dots-lbl" style="display:flex;margin-bottom:10px;">RECURRING FEEDBACK THEMES (${themes.length})</span>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${themes
              .map((t) => {
                const stCls =
                  t.sentiment === "POSITIVE"
                    ? "st-confirmed"
                    : t.sentiment === "NEGATIVE"
                    ? "st-missing"
                    : "st-unclear";
                return `
                  <article class="req-card ${stCls}">
                    <div class="req-card-top">
                      <div>
                        <h4 class="req-title">${escapeHtml(t.theme)}</h4>
                      </div>
                      <div class="task-meta-pills">
                        <span class="status-pill">${escapeHtml(t.sentiment)}</span>
                        <span class="evidence-badge ${t.evidenceVerified ? "verified" : "unverified"}">${
                          t.evidenceVerified ? "Evidence Verified" : "Unverified Quote"
                        }</span>
                      </div>
                    </div>
                    <p class="req-desc">${escapeHtml(t.summary)}</p>
                    ${
                      t.evidenceQuote
                        ? `<div class="evidence-box">
                            <span class="evidence-lbl">Verbatim Client Feedback Quote</span>
                            <blockquote class="evidence-quote">“${escapeHtml(t.evidenceQuote)}”</blockquote>
                          </div>`
                        : ""
                    }
                  </article>
                `;
              })
              .join("")}
          </div>
        </div>

        <div>
          <span class="dots-lbl" style="display:flex;margin-bottom:10px;">ACTIONABLE IMPROVEMENT SUGGESTIONS (${suggestions.length})</span>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${suggestions
              .map(
                (s) => `
              <article class="question-card">
                <div class="req-card-top">
                  <span class="req-title">${escapeHtml(s.title)}</span>
                  <span class="priority-pill ${s.priority === "HIGH" ? "p-high" : s.priority === "LOW" ? "p-low" : "p-medium"}">${escapeHtml(s.priority)}</span>
                </div>
                <p class="question-reason">${escapeHtml(s.action)}</p>
                ${s.relatedTheme ? `<span class="question-related">Related theme: ${escapeHtml(s.relatedTheme)}</span>` : ""}
              </article>
            `
              )
              .join("")}
          </div>
        </div>

        <div>
          <span class="dots-lbl" style="display:flex;margin-bottom:10px;">EDITABLE MARKETING CONTENT DRAFTS (FREELANCER REVIEW REQUIRED)</span>
          ${
            hasPublicConsent
              ? `<div class="snapshot-banner" style="margin-bottom:12px;">
                  <strong>Client Public Testimonial Consent Recorded</strong>
                  <span>You may review, edit, and approve the testimonial draft for public use.</span>
                </div>`
              : `<div class="scope-warning danger" role="alert" style="margin-bottom:12px;">
                  <strong>Public Testimonial Consent Missing</strong>
                  <span>Client consent to share testimonials publicly has NOT been granted. Testimonial publishing remains locked until you record explicit client consent above.</span>
                </div>`
          }
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${assetDefs
              .map((asset) => {
                const isReviewed = Boolean(reviewedMap[asset.key]);
                const val = drafts[asset.field] || "";
                const blockedByConsent = Boolean(asset.isTestimonial && !hasPublicConsent);
                const readyToPublish = isReviewed && !blockedByConsent;
                return `
                  <article class="req-card" data-draft-card="${asset.key}">
                    <div class="req-card-top">
                      <div>
                        <span class="source-tag">AI Suggestion (Editable)</span>
                        <h4 class="req-title" style="margin-top:4px;">${escapeHtml(asset.label)}</h4>
                        <span style="font-size:12px;color:var(--cream-faint);">${escapeHtml(asset.hint)}</span>
                      </div>
                      <span class="task-status-pill ${
                        blockedByConsent ? "ts-blocked" : readyToPublish ? "ts-completed" : "ts-in-progress"
                      }">${blockedByConsent ? "CONSENT REQUIRED" : readyToPublish ? "REVIEWED & READY" : "NEEDS REVIEW"}</span>
                    </div>
                    <textarea class="textarea" data-draft-textarea="${asset.key}" style="min-height:84px;">${escapeHtml(val)}</textarea>
                    <div class="scope-actions-row">
                      <button type="button" class="btn-outline btn-xs" data-save-draft="${asset.key}">Save Draft Edit</button>
                      <button type="button" class="${readyToPublish ? "btn-outline" : "btn-pill"} btn-xs" data-toggle-draft-review="${asset.key}" ${blockedByConsent ? 'disabled title="Explicit client consent is required first"' : ""}>${
                        isReviewed ? "Mark Needs Review" : "Approve after Review"
                      }</button>
                      <button type="button" class="btn-outline btn-xs" data-copy-draft="${asset.key}" ${!readyToPublish ? 'disabled title="Complete review (and client consent for testimonials) before copying for publishing"' : ""}>Copy Approved Copy</button>
                    </div>
                  </article>
                `;
              })
              .join("")}
          </div>
        </div>
      `;
    }

    return `
      <div class="panel-head">
        <h3 class="panel-title" style="font-size:20px;">Client Feedback &amp; Marketing Intelligence</h3>
        <div class="analysis-head-actions">${actionBtnHtml}</div>
      </div>
      ${bodyHtml}
    `;
  }

  function refreshFeedbackPanelIfViewing(projectId) {
    const route = parseRoute();
    if (route.name !== "detail" || route.id !== projectId) return;
    const latest = Store.getProject(projectId);
    if (!latest) return;

    const panel = document.getElementById("feedbackMarketingPanel");
    if (panel) {
      panel.innerHTML = renderFeedbackMarketingPanelInner(latest);
      wireFeedbackMarketingActions(projectId);
    }
  }

  function wireFeedbackMarketingActions(projectId) {
    const panel = document.getElementById("feedbackMarketingPanel");
    if (!panel) return;

    const fbForm = document.getElementById("clientFeedbackForm");
    if (fbForm) {
      fbForm.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
          const rating = Number(document.getElementById("fbRatingSelect")?.value || 5);
          const feedbackText = String(document.getElementById("fbFeedbackText")?.value || "");
          const publicTestimonialConsent = Boolean(document.getElementById("fbPublicConsent")?.checked);
          Store.saveClientFeedback(projectId, { rating, feedbackText, publicTestimonialConsent });
          delete feedbackErrorByProject[projectId];
          refreshFeedbackPanelIfViewing(projectId);
          showToast("Client feedback and consent preferences saved.");
        } catch (err) {
          showToast(err?.message || "Unable to save feedback.", { error: true });
        }
      });
    }

    const analyzeBtn = document.getElementById("analyzeFeedbackBtn");
    const reanalyzeBtn = document.getElementById("reanalyzeFeedbackBtn");
    const triggerAnalyze = () => {
      const latest = Store.getProject(projectId);
      if (latest) requestFeedbackAnalysis(latest);
    };
    if (analyzeBtn) analyzeBtn.addEventListener("click", triggerAnalyze);
    if (reanalyzeBtn) reanalyzeBtn.addEventListener("click", triggerAnalyze);

    panel.querySelectorAll("[data-save-draft]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.saveDraft;
        const ta = panel.querySelector(`[data-draft-textarea="${key}"]`);
        try {
          Store.updateMarketingDraft(projectId, key, { text: ta?.value || "" });
          refreshFeedbackPanelIfViewing(projectId);
          showToast("Marketing draft saved. Mark reviewed when ready.");
        } catch (err) {
          showToast(err?.message || "Unable to save marketing draft.", { error: true });
        }
      });
    });

    panel.querySelectorAll("[data-toggle-draft-review]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.toggleDraftReview;
        const latest = Store.getProject(projectId);
        const currentlyReviewed = Boolean(latest?.marketingReview?.reviewed?.[key]);
        const ta = panel.querySelector(`[data-draft-textarea="${key}"]`);
        try {
          Store.updateMarketingDraft(projectId, key, {
            text: ta?.value || "",
            reviewed: !currentlyReviewed
          });
          refreshFeedbackPanelIfViewing(projectId);
          showToast(!currentlyReviewed ? "Draft marked reviewed and ready." : "Draft moved back to Needs Review.");
        } catch (err) {
          showToast(err?.message || "Unable to update review state.", { error: true });
        }
      });
    });

    panel.querySelectorAll("[data-copy-draft]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.copyDraft;
        const ta = panel.querySelector(`[data-draft-textarea="${key}"]`);
        const text = String(ta?.value || "").trim();
        if (!text) return;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            showToast("Reviewed marketing draft copied to clipboard.");
          } else {
            showToast("Draft is ready inside the editor box for manual copying.");
          }
        } catch {
          showToast("Draft is ready inside the editor box for manual copying.");
        }
      });
    });
  }

  async function requestFeedbackAnalysis(project) {
    if (!project || analyzingFeedbackProjectId === project.id) return;
    const fb = project.feedbackRecord;
    if (!fb || !fb.feedbackText) {
      feedbackErrorByProject[project.id] = "Save client feedback before running AI feedback intelligence.";
      refreshFeedbackPanelIfViewing(project.id);
      return;
    }

    analyzingFeedbackProjectId = project.id;
    delete feedbackErrorByProject[project.id];
    refreshFeedbackPanelIfViewing(project.id);

    try {
      const approvedSnap = project.scopeReview?.approvedSnapshot;
      const response = await fetch(`${API_BASE_URL}/api/ai/feedback/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          projectId: project.id,
          projectTitle: project.title,
          serviceCategory: project.category,
          projectStatus: project.status,
          rating: fb.rating,
          feedbackText: fb.feedbackText,
          clientPublicConsent: Boolean(fb.publicTestimonialConsent),
          approvedScopeSummary: project.analysis?.projectSummary || "",
          approvedRequirements: Array.isArray(approvedSnap?.requirements) ? approvedSnap.requirements : []
        })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message || `Feedback analysis failed with HTTP ${response.status}.`);
      }

      Store.saveFeedbackIntelligence(project.id, payload);
      analyzingFeedbackProjectId = null;
      refreshFeedbackPanelIfViewing(project.id);
      showToast(`Feedback themes and marketing drafts generated for "${project.title}".`);
    } catch (err) {
      analyzingFeedbackProjectId = null;
      const isNetworkErr =
        err instanceof TypeError || /Failed to fetch|NetworkError/i.test(err?.message || "");
      feedbackErrorByProject[project.id] = isNetworkErr
        ? `Could not reach the BriefReady backend at ${API_BASE_URL || "the configured API origin"}. Ensure the Spring Boot server is running on port 8080.`
        : err?.message || "Unable to analyse client feedback.";
      refreshFeedbackPanelIfViewing(project.id);
    }
  }

  function renderTasks() {
    topbarKicker.textContent = "EXECUTION";
    topbarTitle.textContent = "Tasks";
    lastListRoute = "tasks";

    const groups = Store.listAllTasks();
    const allTasksFlat = groups.flatMap((g) => g.taskPlan.tasks);
    const notStarted = allTasksFlat.filter((t) => t.status === "NOT_STARTED").length;
    const inProgress = allTasksFlat.filter((t) => t.status === "IN_PROGRESS").length;
    const completed = allTasksFlat.filter((t) => t.status === "COMPLETED").length;
    const blockedByDepsCount = groups.reduce(
      (sum, g) =>
        sum +
        g.taskPlan.tasks.filter(
          (t) => t.status !== "COMPLETED" && Store.resolveTaskDependencies(g.project, t).isBlocked
        ).length,
      0
    );
    const totalHours = Math.round(allTasksFlat.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0) * 10) / 10;

    if (groups.length === 0) {
      viewRoot.innerHTML = `
        <section class="stage-card">
          <div>
            <span class="dots-lbl">NO GENERATED TASKS YET</span>
            <h2 class="stage-title">Approve a project scope to generate tasks</h2>
            <p class="stage-copy">
              Open a project brief, run requirement analysis, review and approve the project scope, and click <strong>Generate Task Plan</strong> to populate actionable tasks here.
            </p>
          </div>
          <div class="stage-actions">
            <a class="btn-pill" href="#projects">Browse Projects</a>
          </div>
        </section>
      `;
      animateViewEntrance();
      return;
    }

    const filteredGroups = groups
      .filter((g) => taskFilterProject === "ALL" || g.project.id === taskFilterProject)
      .map((g) => {
        const matchingTasks = g.taskPlan.tasks.filter((t) => {
          const isDepBlocked =
            t.status !== "COMPLETED" && Store.resolveTaskDependencies(g.project, t).isBlocked;
          const stOk =
            taskFilterStatus === "ALL"
              ? true
              : taskFilterStatus === "BLOCKED_BY_DEPS"
              ? isDepBlocked
              : t.status === taskFilterStatus;
          const prOk = taskFilterPriority === "ALL" || t.priority === taskFilterPriority;
          return stOk && prOk;
        });
        return { ...g, matchingTasks };
      })
      .filter((g) => g.matchingTasks.length > 0);

    const statusFilters = [
      { key: "ALL", label: "All Statuses" },
      ...Store.TASK_STATUSES.map((s) => ({ key: s, label: formatTaskStatus(s) })),
      { key: "BLOCKED_BY_DEPS", label: `Blocked by Deps (${blockedByDepsCount})` }
    ];

    const schedState = getScheduleViewState();
    const schedRes = schedState.hasResponse && !schedState.isStale ? schedState.response : null;
    const scheduleBtnLabel = generatingSchedule
      ? schedState.hasResponse
        ? "Updating Schedule…"
        : "Generating Schedule…"
      : schedState.hasResponse
      ? "Update Schedule"
      : "Generate Schedule";

    const scheduleBannerHtml = (() => {
      let out = "";
      if (generatingSchedule) {
        out += `
          <div class="analysis-loading" role="status" aria-live="polite" style="margin-bottom:20px;">
            <span class="analysis-spinner" aria-hidden="true"></span>
            <div>
              <div style="font-weight:600;color:var(--cream);">Calculating workload schedule…</div>
              <div style="font-size:13px;color:var(--cream-muted);">Prioritizing active deadlines, dependencies, and working-day capacity on the backend.</div>
            </div>
          </div>
        `;
      }
      if (scheduleError) {
        out += `
          <div class="analysis-error" role="alert" style="margin-bottom:20px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
              <div>
                <strong>Scheduling Backend Error</strong>
                <span style="display:block;">${escapeHtml(scheduleError)}</span>
              </div>
              <button type="button" class="btn-outline btn-xs" id="retryScheduleBtn">Retry</button>
            </div>
          </div>
        `;
      }
      if (schedState.hasResponse && schedState.isStale) {
        out += `
          <div class="scope-warning" role="status" style="margin-bottom:20px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
              <div>
                <strong>Schedule Outdated</strong>
                <span style="display:block;">Tasks, hours, statuses, deadlines, or availability changed since ${escapeHtml(formatDateTime(schedState.savedAt))}. Outdated dates are hidden until you update the schedule.</span>
              </div>
              <button type="button" class="btn-pill btn-xs" id="refreshStaleScheduleBtn" ${generatingSchedule ? "disabled" : ""}>Update Schedule</button>
            </div>
          </div>
        `;
      }
      if (schedRes) {
        const weeks = Array.isArray(schedRes.weeks) ? schedRes.weeks : [];
        const warnings = Array.isArray(schedRes.warnings) ? schedRes.warnings : [];
        out += `
          <section class="panel" aria-label="Workload schedule overview" style="margin-bottom:22px;">
            <div class="panel-head">
              <div>
                <h2 class="panel-title">Workload Schedule Overview</h2>
                <div class="analysis-meta-row" style="margin-top:6px;">
                  <span>Daily Cap: ${escapeHtml(schedRes.dailyCapacityHours)}h/day (${escapeHtml((schedRes.workingDays || []).join(", "))})</span>
                  <span>Remaining Workload: ${escapeHtml(schedRes.totalRemainingHours)}h</span>
                  <span>Scheduled Tasks: ${escapeHtml(schedRes.scheduledTaskCount)}</span>
                  ${schedRes.projectedCompletionDate ? `<span>Projected Completion: ${escapeHtml(formatScheduleDate(schedRes.projectedCompletionDate, true))}</span>` : ""}
                  ${schedRes.overloadedWeekCount > 0 ? `<span style="color:var(--danger);">Overloaded Weeks: ${escapeHtml(schedRes.overloadedWeekCount)}</span>` : ""}
                  ${schedRes.atRiskProjectCount > 0 ? `<span style="color:var(--ember);">At-Risk Projects: ${escapeHtml(schedRes.atRiskProjectCount)}</span>` : ""}
                </div>
              </div>
              <span class="row-id">Updated ${escapeHtml(formatDateTime(schedState.savedAt))}</span>
            </div>
            ${
              weeks.length
                ? `
              <div class="schedule-week-list">
                ${weeks
                  .map((w) => {
                    const barPct = Math.min(100, Math.max(0, Number(w.utilizationPercent) || 0));
                    const fillCls = w.overloaded ? "over" : barPct === 100 ? "done" : "";
                    return `
                      <div class="progress-wrap">
                        <div class="progress-meta">
                          <span>Week of ${escapeHtml(formatScheduleDate(w.weekStart))} (${escapeHtml(w.workingDayCount)} working day${w.workingDayCount === 1 ? "" : "s"}) — ${escapeHtml(w.allocatedHours)}h / ${escapeHtml(w.capacityHours)}h</span>
                          <strong style="${w.overloaded ? "color:var(--danger);" : ""}">${escapeHtml(w.utilizationPercent)}%${w.overloaded ? " • OVERLOADED" : ""}</strong>
                        </div>
                        <div class="progress-bar" role="progressbar" aria-valuenow="${barPct}" aria-valuemin="0" aria-valuemax="100">
                          <div class="progress-fill ${fillCls}" style="width:${barPct}%"></div>
                        </div>
                        ${w.overloaded && w.overloadReason ? `<span style="font-size:12px;color:var(--danger);">${escapeHtml(w.overloadReason)}</span>` : ""}
                      </div>
                    `;
                  })
                  .join("")}
              </div>
            `
                : '<div class="empty-inline">All active project tasks are already completed — zero remaining weekly load.</div>'
            }
            ${
              warnings.length
                ? `
              <div class="schedule-warning-list">
                ${warnings
                  .map(
                    (w) => `
                  <div class="scope-warning ${w.severity === "ERROR" ? "danger" : ""}" role="status">
                    <strong>${escapeHtml(String(w.code || "WARNING").replaceAll("_", " "))}</strong>
                    <span>${escapeHtml(w.message)}</span>
                  </div>
                `
                  )
                  .join("")}
              </div>
            `
                : ""
            }
          </section>
        `;
      }
      return out;
    })();

    viewRoot.innerHTML = `
      <section class="kpi-grid" aria-label="Task execution summary">
        <article class="kpi-card accent">
          <span class="kpi-label">Total Tasks</span>
          <strong class="kpi-value">${allTasksFlat.length}</strong>
          <span class="kpi-note">${totalHours}h total estimated effort</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">In Progress</span>
          <strong class="kpi-value">${inProgress}</strong>
          <span class="kpi-note">${notStarted} not started</span>
        </article>
        <article class="kpi-card accent">
          <span class="kpi-label">Completed</span>
          <strong class="kpi-value">${completed}</strong>
          <span class="kpi-note">Marked done</span>
        </article>
        <article class="kpi-card">
          <span class="kpi-label">Blocked by Deps</span>
          <strong class="kpi-value">${blockedByDepsCount}</strong>
          <span class="kpi-note">Waiting on prerequisites</span>
        </article>
      </section>

      <div class="toolbar">
        <div class="filter-pills" role="group" aria-label="Filter tasks by status">
          ${statusFilters
            .map(
              (f) => `
            <button type="button" class="filter-chip ${taskFilterStatus === f.key ? "active" : ""}" data-task-status-filter="${f.key}">
              ${escapeHtml(f.label)}
            </button>
          `
            )
            .join("")}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
          <select class="select" id="taskProjectFilter" style="width:auto;min-width:190px;padding:7px 14px;" aria-label="Filter by project">
            <option value="ALL">All Projects</option>
            ${groups
              .map(
                (g) => `<option value="${escapeHtml(g.project.id)}" ${taskFilterProject === g.project.id ? "selected" : ""}>${escapeHtml(g.project.title)}</option>`
              )
              .join("")}
          </select>
          <select class="select" id="taskPriorityFilter" style="width:auto;min-width:150px;padding:7px 14px;" aria-label="Filter by priority">
            <option value="ALL">All Priorities</option>
            ${Store.PRIORITIES.map(
              (pr) => `<option value="${pr}" ${taskFilterPriority === pr ? "selected" : ""}>${pr}</option>`
            ).join("")}
          </select>
          <button type="button" class="btn-pill" id="generateScheduleBtn" ${generatingSchedule ? "disabled" : ""}>${escapeHtml(scheduleBtnLabel)}</button>
        </div>
      </div>

      ${scheduleBannerHtml}

      <div style="display:flex;flex-direction:column;gap:22px;">
        ${
          filteredGroups.length
            ? filteredGroups
                .map(({ project, taskPlan, matchingTasks }) => {
                  const phases = taskPlan.phases || [];
                  const knownPhaseIds = new Set(phases.map((ph) => ph.phaseId));
                  const unmappedTasks = matchingTasks.filter((t) => !knownPhaseIds.has(t.phaseId));
                  const projSched = schedRes ? findProjectSchedule(schedRes, project.id) : null;

                  return `
                    <section class="panel" aria-label="Tasks for ${escapeHtml(project.title)}">
                      <div class="panel-head">
                        <div>
                          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                            <span class="row-id">${escapeHtml(project.id)} • Scope v${escapeHtml(taskPlan.scopeVersion)}</span>
                            ${projSched ? renderDeadlineStatusBadge(projSched.deadlineStatus) : ""}
                            ${
                              projSched && projSched.projectedEnd
                                ? `<span class="row-id">Projected finish: ${escapeHtml(formatScheduleDate(projSched.projectedEnd, true))}</span>`
                                : ""
                            }
                          </div>
                          <h2 class="panel-title">${escapeHtml(project.title)}</h2>
                        </div>
                        <a class="panel-link" href="#project/${encodeURIComponent(project.id)}">Open Project Brief →</a>
                      </div>
                      ${renderProgressBar(Store.getProjectProgress(project), "Project Progress")}
                      ${
                        taskPlan.outdated
                          ? `
                        <div class="scope-warning danger" role="alert">
                          <strong>Outdated Scope Plan</strong>
                          <span>Project scope changed after this task plan was generated. Review and regenerate on the project page.</span>
                        </div>
                      `
                          : ""
                      }
                      ${phases
                        .map((phase) => {
                          const phaseTasks = matchingTasks.filter((t) => t.phaseId === phase.phaseId);
                          if (!phaseTasks.length) return "";
                          return `
                            <div class="phase-group">
                              <div class="phase-head">
                                <h3 class="phase-name">${escapeHtml(phase.phaseName)}</h3>
                                <span class="row-id">${escapeHtml(phase.phaseId)} • ${escapeHtml(getPhaseProgressLabel(taskPlan.tasks, phase.phaseId))}</span>
                              </div>
                              ${phaseTasks.map((t) => renderEditableTaskCard(project, t)).join("")}
                            </div>
                          `;
                        })
                        .join("")}
                      ${
                        unmappedTasks.length
                          ? `
                        <div class="phase-group">
                          <div class="phase-head">
                            <h3 class="phase-name">Additional Tasks</h3>
                            <span class="row-id">UNMAPPED</span>
                          </div>
                          ${unmappedTasks.map((t) => renderEditableTaskCard(project, t)).join("")}
                        </div>
                      `
                          : ""
                      }
                    </section>
                  `;
                })
                .join("")
            : '<div class="panel"><div class="empty-inline">No tasks match the selected filters.</div></div>'
        }
      </div>
    `;

    viewRoot.querySelectorAll("[data-task-status-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        taskFilterStatus = btn.dataset.taskStatusFilter;
        renderTasks();
      });
    });

    const projSelect = document.getElementById("taskProjectFilter");
    if (projSelect) {
      projSelect.addEventListener("change", (e) => {
        taskFilterProject = e.target.value;
        renderTasks();
      });
    }

    const prioSelect = document.getElementById("taskPriorityFilter");
    if (prioSelect) {
      prioSelect.addEventListener("change", (e) => {
        taskFilterPriority = e.target.value;
        renderTasks();
      });
    }

    const genSchedBtn = document.getElementById("generateScheduleBtn");
    if (genSchedBtn) {
      genSchedBtn.addEventListener("click", () => generateWorkspaceSchedule(renderTasks));
    }

    const retrySchedBtn = document.getElementById("retryScheduleBtn");
    if (retrySchedBtn) {
      retrySchedBtn.addEventListener("click", () => generateWorkspaceSchedule(renderTasks));
    }

    const staleSchedBtn = document.getElementById("refreshStaleScheduleBtn");
    if (staleSchedBtn) {
      staleSchedBtn.addEventListener("click", () => generateWorkspaceSchedule(renderTasks));
    }

    wireTaskCardInteractions(viewRoot, renderTasks);
    animateViewEntrance();
  }

  function wireTaskCardInteractions(containerEl, onRerender) {
    if (!containerEl) return;

    const trySetTaskStatus = (pid, tid, nextStatus) => {
      const proj = Store.getProject(pid);
      const task = proj?.taskPlan?.tasks?.find((t) => t.taskId === tid);
      if (!proj || !task) return;

      if (nextStatus === "COMPLETED") {
        const depState = Store.resolveTaskDependencies(proj, task);
        if (depState.isBlocked) {
          pendingBlockedCompleteKey = `${pid}::${tid}`;
          onRerender();
          showToast(
            `Task ${tid} has ${depState.blockingTasks.length} incomplete dependency(ies). Confirm completion to override.`,
            { error: true }
          );
          return;
        }
      }

      pendingBlockedCompleteKey = null;
      Store.updateTask(pid, tid, { status: nextStatus });
      onRerender();
      showToast(`Task ${tid} status updated to ${formatTaskStatus(nextStatus)}.`);
    };

    containerEl.querySelectorAll("[data-task-status-select]").forEach((sel) => {
      sel.addEventListener("change", () => {
        trySetTaskStatus(sel.dataset.projectId, sel.dataset.taskId, sel.value);
      });
    });

    containerEl.querySelectorAll("[data-mark-complete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        trySetTaskStatus(btn.dataset.projectId, btn.dataset.taskId, "COMPLETED");
      });
    });

    containerEl.querySelectorAll("[data-confirm-blocked-complete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.dataset.projectId;
        const tid = btn.dataset.taskId;
        pendingBlockedCompleteKey = null;
        Store.updateTask(pid, tid, { status: "COMPLETED" });
        onRerender();
        showToast(`Task ${tid} marked COMPLETED (dependency warning acknowledged).`);
      });
    });

    containerEl.querySelectorAll("[data-cancel-blocked-complete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pendingBlockedCompleteKey = null;
        onRerender();
      });
    });

    containerEl.querySelectorAll("[data-edit-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingTaskKey = `${btn.dataset.projectId}::${btn.dataset.taskId}`;
        onRerender();
      });
    });

    containerEl.querySelectorAll("[data-cancel-task-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingTaskKey = null;
        onRerender();
      });
    });

    containerEl.querySelectorAll("[data-task-edit-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const pid = form.dataset.projectId;
        const tid = form.dataset.taskId;
        const fd = new FormData(form);
        const hours = Number(fd.get("estimatedHours"));
        if (!Number.isFinite(hours) || hours <= 0 || hours > 200) {
          showToast("Estimated hours must be between 0.5 and 200.", { error: true });
          return;
        }
        const nextStatus = String(fd.get("status") || "NOT_STARTED");
        const proj = Store.getProject(pid);
        const task = proj?.taskPlan?.tasks?.find((t) => t.taskId === tid);
        const isDepBlocked = proj && task && Store.resolveTaskDependencies(proj, task).isBlocked;

        if (nextStatus === "COMPLETED" && isDepBlocked) {
          Store.updateTask(pid, tid, {
            title: fd.get("title"),
            description: fd.get("description"),
            priority: fd.get("priority"),
            estimatedHours: hours
          });
          editingTaskKey = null;
          pendingBlockedCompleteKey = `${pid}::${tid}`;
          onRerender();
          showToast(`Task ${tid} details saved. Confirm completion below because dependencies are incomplete.`, { error: true });
          return;
        }

        Store.updateTask(pid, tid, {
          title: fd.get("title"),
          description: fd.get("description"),
          priority: fd.get("priority"),
          estimatedHours: hours,
          status: nextStatus
        });
        editingTaskKey = null;
        pendingBlockedCompleteKey = null;
        onRerender();
        showToast(`Task ${tid} updated.`);
      });
    });

    // Subtask handlers
    containerEl.querySelectorAll("[data-toggle-subtask]").forEach((cb) => {
      cb.addEventListener("change", () => {
        Store.toggleSubtask(cb.dataset.projectId, cb.dataset.taskId, cb.dataset.subtaskId);
        onRerender();
      });
    });

    containerEl.querySelectorAll("[data-add-subtask-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const pid = form.dataset.projectId;
        const tid = form.dataset.taskId;
        const input = form.querySelector('input[name="subtaskTitle"]');
        const title = input ? input.value.trim() : "";
        if (!title) {
          showToast("Enter a subtask title before adding.", { error: true });
          return;
        }
        Store.addSubtask(pid, tid, title);
        onRerender();
        showToast(`Subtask added to ${tid}.`);
      });
    });

    containerEl.querySelectorAll("[data-edit-subtask]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingSubtaskKey = `${btn.dataset.projectId}::${btn.dataset.taskId}::${btn.dataset.subtaskId}`;
        onRerender();
      });
    });

    containerEl.querySelectorAll("[data-cancel-subtask-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingSubtaskKey = null;
        onRerender();
      });
    });

    containerEl.querySelectorAll("[data-subtask-edit-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = form.querySelector('input[name="subtaskTitle"]');
        const title = input ? input.value.trim() : "";
        if (!title) return;
        Store.updateSubtask(form.dataset.projectId, form.dataset.taskId, form.dataset.subtaskId, { title });
        editingSubtaskKey = null;
        onRerender();
        showToast("Subtask updated.");
      });
    });

    containerEl.querySelectorAll("[data-remove-subtask]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = `${btn.dataset.projectId}::${btn.dataset.taskId}::${btn.dataset.subtaskId}`;
        if (editingSubtaskKey === key) editingSubtaskKey = null;
        Store.removeSubtask(btn.dataset.projectId, btn.dataset.taskId, btn.dataset.subtaskId);
        onRerender();
        showToast("Subtask removed.");
      });
    });
  }

  function renderEditableTaskCard(project, task) {
    const key = `${project.id}::${task.taskId}`;
    const isEditing = editingTaskKey === key;

    if (isEditing) {
      return `
        <form class="task-edit-form" data-task-edit-form data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}">
          <div class="row-top">
            <span class="task-id-pill">${escapeHtml(task.taskId)} — Editing Task</span>
            <span style="font-size:12px;color:var(--cream-faint);">AI suggestion: ${escapeHtml(task.aiSuggestedHours || task.estimatedHours)}h</span>
          </div>
          <div class="form-grid">
            <div class="field full">
              <label class="field-label">Task Title</label>
              <input class="input" name="title" type="text" value="${escapeHtml(task.title)}" required />
            </div>
            <div class="field">
              <label class="field-label">Priority</label>
              <select class="select" name="priority">
                ${Store.PRIORITIES.map(
                  (p) => `<option value="${p}" ${task.priority === p ? "selected" : ""}>${p}</option>`
                ).join("")}
              </select>
            </div>
            <div class="field">
              <label class="field-label">Estimated Duration (Hours)</label>
              <input class="input" name="estimatedHours" type="number" step="0.5" min="0.5" max="200" value="${escapeHtml(task.estimatedHours)}" required />
            </div>
            <div class="field">
              <label class="field-label">Status</label>
              <select class="select" name="status">
                ${availableTaskStatuses(task)
                  .map(
                    (s) => `<option value="${s}" ${task.status === s ? "selected" : ""}>${escapeHtml(formatTaskStatus(s))}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="field full">
              <label class="field-label">Description</label>
              <textarea class="textarea" name="description" style="min-height:80px;" required>${escapeHtml(task.description)}</textarea>
            </div>
          </div>
          <div class="scope-actions-row">
            <button type="submit" class="btn-pill btn-xs">Save Task</button>
            <button type="button" class="btn-outline btn-xs" data-cancel-task-edit>Cancel</button>
          </div>
        </form>
      `;
    }

    const prioCls = task.priority === "HIGH" ? "p-high" : task.priority === "LOW" ? "p-low" : "p-medium";
    const statusSlug = taskStatusSlug(task.status);
    const editedHoursNote =
      task.aiSuggestedHours && Number(task.aiSuggestedHours) !== Number(task.estimatedHours)
        ? ` (AI: ${task.aiSuggestedHours}h)`
        : " (AI suggestion)";
    const depState = Store.resolveTaskDependencies(project, task);
    const isDepBlocked = task.status !== "COMPLETED" && depState.isBlocked;
    const confirmPending = pendingBlockedCompleteKey === key;
    const schedState = getScheduleViewState();
    const taskSched =
      schedState.hasResponse && !schedState.isStale
        ? findTaskSchedule(schedState.response, project.id, task.taskId)
        : null;

    return `
      <article class="task-card ${isDepBlocked ? "is-dep-blocked" : ""}">
        <div class="task-card-top">
          <div>
            <span class="task-id-pill">${escapeHtml(task.taskId)}</span>
            <h4 class="req-title">${escapeHtml(task.title)}</h4>
          </div>
          <div class="task-meta-pills">
            <span class="priority-pill ${prioCls}">${escapeHtml(task.priority)}</span>
            <span class="hours-pill">${escapeHtml(task.estimatedHours)}h${escapeHtml(editedHoursNote)}</span>
            ${
              taskSched && taskSched.schedulable
                ? `<span class="hours-pill">${escapeHtml(
                    taskSched.scheduledStart === taskSched.scheduledEnd
                      ? formatScheduleDate(taskSched.scheduledStart)
                      : `${formatScheduleDate(taskSched.scheduledStart)} → ${formatScheduleDate(taskSched.scheduledEnd)}`
                  )}</span>`
                : ""
            }
            <span class="task-status-pill ts-${statusSlug}">${escapeHtml(formatTaskStatus(task.status))}</span>
            ${isDepBlocked ? '<span class="task-status-pill ts-blocked">Blocked by Deps</span>' : ""}
          </div>
        </div>
        <p class="req-desc">${escapeHtml(task.description)}</p>
        <div class="row-meta" style="font-size:12.5px;">
          <span>Scope: ${(task.relatedRequirementIds || []).map(escapeHtml).join(", ") || "—"}</span>
          <span>Depends on: ${(task.dependencies || []).length ? task.dependencies.map(escapeHtml).join(", ") : "None"}</span>
        </div>
        ${renderTaskScheduleDetails(taskSched)}
        ${renderDependencyBlock(project, task)}
        ${renderSubtasksSection(project, task, true)}
        ${
          (task.acceptanceCriteria || []).length
            ? `
          <div>
            <span style="font-family:var(--label);font-size:9.5px;letter-spacing:0.06em;text-transform:uppercase;color:var(--cream-faint);">Acceptance Criteria</span>
            <ul class="criteria-list">
              ${task.acceptanceCriteria.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
            </ul>
          </div>
        `
            : ""
        }
        ${
          confirmPending
            ? `
          <div class="dep-blocked-banner" role="alert">
            <strong>Incomplete Dependencies Warning</strong>
            <span>This task depends on ${depState.blockingTasks.map((b) => escapeHtml(`${b.taskId} (${formatTaskStatus(b.status)})`)).join(", ")}. Mark completed anyway?</span>
            <div class="scope-actions-row">
              <button type="button" class="btn-pill btn-xs" data-confirm-blocked-complete data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}">Confirm Complete</button>
              <button type="button" class="btn-outline btn-xs" data-cancel-blocked-complete>Cancel</button>
            </div>
          </div>
        `
            : ""
        }
        <div class="task-controls-row">
          <div class="scope-actions-row">
            <select class="select task-status-select" data-task-status-select data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}" aria-label="Status for ${escapeHtml(task.title)}">
              ${availableTaskStatuses(task)
                .map(
                  (s) => `<option value="${s}" ${task.status === s ? "selected" : ""}>${escapeHtml(formatTaskStatus(s))}</option>`
                )
                .join("")}
            </select>
            ${
              task.status !== "COMPLETED"
                ? `<button type="button" class="btn-pill btn-xs" data-mark-complete data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}">Mark Complete</button>`
                : ""
            }
          </div>
          <button type="button" class="btn-outline btn-xs" data-edit-task data-project-id="${escapeHtml(project.id)}" data-task-id="${escapeHtml(task.taskId)}">Edit Task</button>
        </div>
      </article>
    `;
  }

  function computeDailyCapacityLabel(weeklyHoursRaw, dayCount) {
    const hrs = Math.max(1, Math.min(100, Number(weeklyHoursRaw) || 0));
    if (!dayCount) {
      return "Select at least one working day to calculate daily capacity.";
    }
    const perDay = Math.round((hrs / dayCount) * 100) / 100;
    return `Daily capacity: ${perDay}h / working day across ${dayCount} day${dayCount === 1 ? "" : "s"} (${hrs}h / week)`;
  }

  function renderSettings() {
    topbarKicker.textContent = "PREFERENCES";
    topbarTitle.textContent = "Settings";
    lastListRoute = "settings";

    const settings = Store.getSettings();
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    if (!Array.isArray(settingsBlockedDatesDraft)) {
      settingsBlockedDatesDraft = [...(settings.blockedDates || [])];
    }

    const renderBlockedDateChips = (dates) => {
      if (!dates.length) {
        return '<span class="field-hint">No blocked dates scheduled. Add specific dates below to mark vacation or unavailable workdays.</span>';
      }
      return dates
        .map(
          (d) => `
        <span class="filter-chip active" style="display:inline-flex;align-items:center;gap:6px;">
          <span>${escapeHtml(formatScheduleDate(d, true))} (${escapeHtml(d)})</span>
          <button type="button" data-remove-blocked-date="${escapeHtml(d)}" aria-label="Remove blocked date ${escapeHtml(d)}" style="color:inherit;font-weight:700;padding:0 2px;">×</button>
        </span>
      `
        )
        .join("");
    };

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
              <span class="field-hint" id="dailyCapacityHint">${escapeHtml(
                computeDailyCapacityLabel(settings.weeklyCapacityHours, settings.workingDays.length)
              )}</span>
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

            <div class="field">
              <label class="field-label" for="blockedDateInput">Blocked Dates / Time Off <span class="field-hint">(optional)</span></label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <input class="input" id="blockedDateInput" type="date" style="width:auto;flex:1;min-width:170px;" />
                <button type="button" class="btn-outline btn-xs" id="addBlockedDateBtn">Add Day Off</button>
              </div>
              <div class="filter-pills" id="blockedDatesList" style="margin-top:6px;">
                ${renderBlockedDateChips(settingsBlockedDatesDraft)}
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
          <div class="field" style="margin-top:4px;">
            <label class="ack-check" for="settingsAnalyticsConsent">
              <input type="checkbox" id="settingsAnalyticsConsent" ${settings.intakeAnalyticsConsent ? "checked" : ""} />
              <span>Enable privacy-safe client intake behaviour analytics (tracks step completion, skipped fields &amp; form drop-offs only — zero personal names or request text).</span>
            </label>
          </div>
          <div class="slat-rule"></div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;">
            <button type="button" class="btn-outline" id="settingsDemoBtn">Load Demo Projects</button>
            <button type="button" class="btn-outline" id="resetAnalyticsBtn">Reset Intake Analytics</button>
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

    const refreshDailyHint = () => {
      const hintEl = document.getElementById("dailyCapacityHint");
      const hoursEl = document.getElementById("setHours");
      if (!hintEl || !hoursEl) return;
      const checkedCount = viewRoot.querySelectorAll('input[name="workingDays"]:checked').length;
      hintEl.textContent = computeDailyCapacityLabel(hoursEl.value, checkedCount);
    };

    const hoursInput = document.getElementById("setHours");
    if (hoursInput) {
      hoursInput.addEventListener("input", refreshDailyHint);
    }

    viewRoot.querySelectorAll('input[name="workingDays"]').forEach((cb) => {
      cb.addEventListener("change", () => {
        cb.closest("label").classList.toggle("active", cb.checked);
        refreshDailyHint();
      });
    });

    const wireBlockedRemoveButtons = () => {
      viewRoot.querySelectorAll("[data-remove-blocked-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const d = btn.dataset.removeBlockedDate;
          settingsBlockedDatesDraft = (settingsBlockedDatesDraft || []).filter((x) => x !== d);
          const listEl = document.getElementById("blockedDatesList");
          if (listEl) {
            listEl.innerHTML = renderBlockedDateChips(settingsBlockedDatesDraft);
            wireBlockedRemoveButtons();
          }
        });
      });
    };
    wireBlockedRemoveButtons();

    const addBlockedBtn = document.getElementById("addBlockedDateBtn");
    const blockedInput = document.getElementById("blockedDateInput");
    if (addBlockedBtn && blockedInput) {
      addBlockedBtn.addEventListener("click", () => {
        const val = String(blockedInput.value || "").trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
          showToast("Choose a valid date to add as a blocked day off.", { error: true });
          return;
        }
        if (!settingsBlockedDatesDraft.includes(val)) {
          settingsBlockedDatesDraft = [...settingsBlockedDatesDraft, val].sort();
        }
        blockedInput.value = "";
        const listEl = document.getElementById("blockedDatesList");
        if (listEl) {
          listEl.innerHTML = renderBlockedDateChips(settingsBlockedDatesDraft);
          wireBlockedRemoveButtons();
        }
      });
    }

    document.getElementById("settingsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const checkedDays = Array.from(viewRoot.querySelectorAll('input[name="workingDays"]:checked')).map(
        (el) => el.value
      );
      if (checkedDays.length === 0) {
        showToast("Select at least one working day before saving preferences.", { error: true });
        return;
      }
      const saved = Store.saveSettings({
        studioName: document.getElementById("setStudioName").value,
        weeklyCapacityHours: document.getElementById("setHours").value,
        currency: document.getElementById("setCurrency").value,
        workingDays: checkedDays,
        blockedDates: settingsBlockedDatesDraft
      });
      settingsBlockedDatesDraft = [...(saved.blockedDates || [])];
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

    const settingsAnalyticsCb = document.getElementById("settingsAnalyticsConsent");
    if (settingsAnalyticsCb) {
      settingsAnalyticsCb.addEventListener("change", () => {
        Store.setIntakeAnalyticsConsent(settingsAnalyticsCb.checked);
        syncIntakeConsentControl();
        showToast(
          settingsAnalyticsCb.checked
            ? "Privacy-safe intake behaviour analytics enabled."
            : "Intake behaviour analytics disabled."
        );
      });
    }

    const resetAnalyticsBtn = document.getElementById("resetAnalyticsBtn");
    if (resetAnalyticsBtn) {
      resetAnalyticsBtn.addEventListener("click", () => {
        Store.resetIntakeAnalytics();
        showToast("Aggregate intake analytics counters reset.");
      });
    }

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
        settingsBlockedDatesDraft = null;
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
    settingsBlockedDatesDraft = null;
    renderCurrentRoute();
  });

  populateCategories();
  syncSidebarCounts();
  renderCurrentRoute();
})();
