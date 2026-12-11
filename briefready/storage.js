/**
 * BriefReady Workspace Data Repository (Milestone 1 — localStorage adapter)
 *
 * Designed with clean async-compatible repository methods and DTO shapes so
 * each method can later be swapped for Spring Boot REST API calls
 * (e.g., GET/POST /api/projects, PATCH /api/projects/{id}/status)
 * without rewriting UI components.
 *
 * Security note: Never store credentials, tokens, or sensitive secrets here.
 */
(() => {
  "use strict";

  const STORAGE_KEY = "briefready.workspace.v1";

  const PROJECT_STATUSES = [
    "Request Received",
    "Scoping",
    "In Progress",
    "In Review",
    "Completed"
  ];

  const ACTIVE_STATUSES = ["Scoping", "In Progress", "In Review"];

  const PROJECT_CATEGORIES = [
    "Brand & Identity",
    "Web Design & Development",
    "Product UI/UX",
    "Copy & Content Strategy",
    "Consulting & Audit",
    "Other"
  ];

  const DEFAULT_SETTINGS = {
    studioName: "Independent Freelance Studio",
    weeklyCapacityHours: 32,
    currency: "USD",
    workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"]
  };

  function safeParse(raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function loadState() {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? safeParse(raw) : null;
    const projects = Array.isArray(parsed?.projects) ? parsed.projects : [];
    const settings = Object.assign({}, DEFAULT_SETTINGS, parsed?.settings || {});
    const seq = typeof parsed?.seq === "number" ? parsed.seq : projects.length;
    return { projects, settings, seq };
  }

  function saveState(state) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function generateProjectId(seq) {
    const year = new Date().getFullYear();
    const num = String(seq).padStart(4, "0");
    const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `BR-${year}-${num}-${suffix}`;
  }

  function sortNewestFirst(list) {
    return [...list].sort((a, b) => {
      const ta = Date.parse(b.createdAt) || 0;
      const tb = Date.parse(a.createdAt) || 0;
      return ta - tb;
    });
  }

  const BriefReadyStore = {
    STATUSES: PROJECT_STATUSES,
    ACTIVE_STATUSES,
    CATEGORIES: PROJECT_CATEGORIES,

    listProjects() {
      const state = loadState();
      return sortNewestFirst(state.projects);
    },

    getProject(id) {
      const state = loadState();
      return state.projects.find((p) => p.id === id) || null;
    },

    createProject(payload) {
      const state = loadState();
      const nextSeq = state.seq + 1;
      const now = new Date().toISOString();

      const project = {
        id: generateProjectId(nextSeq),
        clientName: String(payload.clientName || "").trim(),
        title: String(payload.title || "").trim(),
        category: String(payload.category || "").trim(),
        // Preserve original client request verbatim as submitted
        originalRequest: String(payload.originalRequest ?? ""),
        expectedDeadline: payload.expectedDeadline ? String(payload.expectedDeadline).trim() : "",
        additionalContext: payload.additionalContext ? String(payload.additionalContext) : "",
        status: "Request Received",
        createdAt: now,
        updatedAt: now
      };

      state.projects.push(project);
      state.seq = nextSeq;
      saveState(state);
      return project;
    },

    updateProjectStatus(id, nextStatus) {
      if (!PROJECT_STATUSES.includes(nextStatus)) {
        throw new Error(`Invalid project status: ${nextStatus}`);
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === id);
      if (!target) return null;
      target.status = nextStatus;
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    updateProjectAnalysis(id, analysis) {
      if (!analysis || typeof analysis !== "object") {
        throw new Error("Analysis payload must be a valid object.");
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === id);
      if (!target) return null;
      target.analysis = JSON.parse(JSON.stringify(analysis));
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    deleteProject(id) {
      const state = loadState();
      const before = state.projects.length;
      state.projects = state.projects.filter((p) => p.id !== id);
      if (state.projects.length === before) return false;
      saveState(state);
      return true;
    },

    getMetrics() {
      const projects = loadState().projects;
      const total = projects.length;
      const active = projects.filter((p) => ACTIVE_STATUSES.includes(p.status)).length;
      const pendingRequests = projects.filter((p) => p.status === "Request Received").length;
      const completed = projects.filter((p) => p.status === "Completed").length;
      return { total, active, pendingRequests, completed };
    },

    getSettings() {
      return loadState().settings;
    },

    saveSettings(nextSettings) {
      const state = loadState();
      state.settings = Object.assign({}, DEFAULT_SETTINGS, state.settings, {
        studioName: String(nextSettings.studioName || DEFAULT_SETTINGS.studioName).trim(),
        weeklyCapacityHours: Math.max(1, Math.min(100, Number(nextSettings.weeklyCapacityHours) || DEFAULT_SETTINGS.weeklyCapacityHours)),
        currency: String(nextSettings.currency || DEFAULT_SETTINGS.currency),
        workingDays: Array.isArray(nextSettings.workingDays) ? nextSettings.workingDays : DEFAULT_SETTINGS.workingDays
      });
      saveState(state);
      return state.settings;
    },

    seedDemoProjects() {
      const state = loadState();
      if (state.projects.length > 0) return state.projects;

      const now = Date.now();
      const iso = (daysAgo) => new Date(now - daysAgo * 86400000).toISOString();
      const futureDate = (daysAhead) => {
        const d = new Date(now + daysAhead * 86400000);
        return d.toISOString().slice(0, 10);
      };

      const demos = [
        {
          id: "BR-2026-0001-K9M",
          clientName: "Nadia Vance — Meridian Botanicals",
          title: "Seasonal Packaging & Storefront Refresh",
          category: "Brand & Identity",
          originalRequest:
            "Hi! We are launching three new herbal apothecary blends next quarter and our current Shopify site feels dated. We probably need updated product labels, maybe a landing page redesign, and some email templates? Not totally sure on full scope yet, hoping to launch in about 6 weeks if possible.",
          expectedDeadline: futureDate(42),
          additionalContext: "Existing brand guidelines are in Figma; team prefers weekly async check-ins on Thursdays.",
          status: "Request Received",
          createdAt: iso(0.2),
          updatedAt: iso(0.2)
        },
        {
          id: "BR-2026-0002-T4P",
          clientName: "Julian Mercer — Alder & Co.",
          title: "B2B Client Portal UX Architecture",
          category: "Product UI/UX",
          originalRequest:
            "Our operations team spends hours emailing PDFs to wholesale buyers. We want a lightweight portal where buyers can view order status, download invoices, and submit reorders without calling support. Need wireframes and a clickable prototype before our engineering sprint.",
          expectedDeadline: futureDate(28),
          additionalContext: "Engineering uses React + Spring Boot; focus on mobile tablet usability for warehouse managers.",
          status: "In Progress",
          createdAt: iso(4),
          updatedAt: iso(1)
        },
        {
          id: "BR-2026-0003-R7L",
          clientName: "Elena Rostova — Kestrel Audio",
          title: "Studio Monitor Product Launch Site",
          category: "Web Design & Development",
          originalRequest:
            "Launching our flagship near-field monitor in March. Looking for a moody, editorial single-page showcase with technical specs, sound sample triggers, and dealer inquiry routing.",
          expectedDeadline: futureDate(18),
          additionalContext: "High-res photography and 3D renders already shot.",
          status: "Scoping",
          createdAt: iso(2),
          updatedAt: iso(1.5)
        },
        {
          id: "BR-2026-0004-W2N",
          clientName: "Devon Brooks — Hearthstone Roasters",
          title: "Wholesale Trade Messaging & Onboarding Kit",
          category: "Copy & Content Strategy",
          originalRequest:
            "Need crisp copywriting for our new wholesale pitch deck, cafe partner onboarding guide, and automated welcome sequence.",
          expectedDeadline: "",
          additionalContext: "Completed final sign-off and delivered full copy package.",
          status: "Completed",
          createdAt: iso(14),
          updatedAt: iso(3)
        }
      ];

      state.projects = demos;
      state.seq = 4;
      saveState(state);
      return state.projects;
    },

    clearWorkspaceData() {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  };

  window.BriefReadyStore = BriefReadyStore;
})();
