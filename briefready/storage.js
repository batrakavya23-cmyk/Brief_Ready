/**
 * BriefReady Workspace Data Repository (Milestones 1–3 — localStorage adapter)
 *
 * Designed with clean repository methods and DTO shapes so each method can
 * later be swapped for Spring Boot REST API calls without rewriting UI views.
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

  const SCOPE_STATUSES = [
    "ANALYSIS_PENDING",
    "NEEDS_CLARIFICATION",
    "READY_FOR_APPROVAL",
    "APPROVED"
  ];

  const REQUIREMENT_CATEGORIES = [
    "DELIVERABLE",
    "FEATURE",
    "DESIGN",
    "CONTENT",
    "TECHNICAL",
    "DEADLINE",
    "BUDGET",
    "RESPONSIBILITY",
    "ACCEPTANCE_CRITERIA",
    "OTHER"
  ];

  const REQUIREMENT_STATUSES = ["CONFIRMED", "UNCLEAR", "MISSING"];
  const PRIORITIES = ["HIGH", "MEDIUM", "LOW"];
  // Active execution statuses exposed for selection; legacy "BLOCKED" remains readable for backward compatibility.
  const TASK_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"];
  const ALL_TASK_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "BLOCKED"];

  const DEFAULT_SETTINGS = {
    studioName: "Independent Freelance Studio",
    weeklyCapacityHours: 32,
    currency: "USD",
    workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    blockedDates: [],
    intakeAnalyticsConsent: false
  };

  const TRACKED_INTAKE_FIELDS = [
    { key: "clientName", label: "Client Name", required: true },
    { key: "title", label: "Project Title", required: true },
    { key: "category", label: "Service Category", required: true },
    { key: "expectedDeadline", label: "Expected Deadline", required: false },
    { key: "originalRequest", label: "Original Project Request", required: true },
    { key: "additionalContext", label: "Additional Context", required: false }
  ];

  const MARKETING_ASSET_MAP = {
    linkedin: { draftField: "linkedinPost", label: "LinkedIn Post" },
    social: { draftField: "socialCaption", label: "Social Caption" },
    portfolio: { draftField: "portfolioDescription", label: "Portfolio Description" },
    testimonial: { draftField: "testimonialQuote", label: "Client Testimonial" },
    caseStudy: { draftField: "caseStudySummary", label: "Case Study" }
  };

  function createEmptyAnalytics() {
    const fieldStats = {};
    for (const f of TRACKED_INTAKE_FIELDS) {
      fieldStats[f.key] = { completed: 0, skipped: 0 };
    }
    return {
      startedCount: 0,
      submittedCount: 0,
      abandonedCount: 0,
      resumedCount: 0,
      totalSectionsCompleted: 0,
      fieldStats,
      categorySelections: {},
      deadlineProvidedOnSubmit: 0,
      deadlineSkippedOnSubmit: 0,
      contextProvidedOnSubmit: 0,
      contextSkippedOnSubmit: 0,
      lastUpdatedAt: ""
    };
  }

  function normalizeAnalytics(raw) {
    const base = createEmptyAnalytics();
    if (!raw || typeof raw !== "object") return base;
    base.startedCount = Math.max(0, Number(raw.startedCount) || 0);
    base.submittedCount = Math.max(0, Number(raw.submittedCount) || 0);
    base.abandonedCount = Math.max(0, Number(raw.abandonedCount) || 0);
    base.resumedCount = Math.max(0, Number(raw.resumedCount) || 0);
    base.totalSectionsCompleted = Math.max(0, Number(raw.totalSectionsCompleted) || 0);
    base.deadlineProvidedOnSubmit = Math.max(0, Number(raw.deadlineProvidedOnSubmit) || 0);
    base.deadlineSkippedOnSubmit = Math.max(0, Number(raw.deadlineSkippedOnSubmit) || 0);
    base.contextProvidedOnSubmit = Math.max(0, Number(raw.contextProvidedOnSubmit) || 0);
    base.contextSkippedOnSubmit = Math.max(0, Number(raw.contextSkippedOnSubmit) || 0);
    base.lastUpdatedAt = typeof raw.lastUpdatedAt === "string" ? raw.lastUpdatedAt : "";
    for (const f of TRACKED_INTAKE_FIELDS) {
      const entry = raw.fieldStats && raw.fieldStats[f.key];
      if (entry && typeof entry === "object") {
        base.fieldStats[f.key] = {
          completed: Math.max(0, Number(entry.completed) || 0),
          skipped: Math.max(0, Number(entry.skipped) || 0)
        };
      }
    }
    if (raw.categorySelections && typeof raw.categorySelections === "object") {
      for (const [k, v] of Object.entries(raw.categorySelections)) {
        if (PROJECT_CATEGORIES.includes(k)) {
          base.categorySelections[k] = Math.max(0, Number(v) || 0);
        }
      }
    }
    return base;
  }

  function sanitizeBlockedDates(raw) {
    const items = Array.isArray(raw)
      ? raw
      : typeof raw === "string"
      ? raw.split(/[\s,;]+/)
      : [];
    const unique = new Set();
    for (const item of items) {
      const val = String(item || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) continue;
      const ms = Date.parse(`${val}T00:00:00Z`);
      if (!Number.isNaN(ms)) unique.add(val);
    }
    return Array.from(unique).sort();
  }

  function safeParse(raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? safeParse(raw) : null;
    const projects = Array.isArray(parsed?.projects) ? parsed.projects : [];
    const settings = Object.assign({}, DEFAULT_SETTINGS, parsed?.settings || {});
    settings.workingDays = Array.isArray(settings.workingDays) ? settings.workingDays : [...DEFAULT_SETTINGS.workingDays];
    settings.blockedDates = sanitizeBlockedDates(settings.blockedDates);
    settings.intakeAnalyticsConsent = Boolean(settings.intakeAnalyticsConsent);
    const seq = typeof parsed?.seq === "number" ? parsed.seq : projects.length;
    const scheduleSnapshot =
      parsed?.scheduleSnapshot && typeof parsed.scheduleSnapshot === "object"
        ? parsed.scheduleSnapshot
        : null;
    const intakeAnalytics = normalizeAnalytics(parsed?.intakeAnalytics);
    return { projects, settings, seq, scheduleSnapshot, intakeAnalytics };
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

  function fnv1aHash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }

  function computeScopeDigest(project, scopeReview) {
    const sr = scopeReview || project.scopeReview || {};
    const reqs = Array.isArray(sr.workingRequirements) ? sr.workingRequirements : [];
    const canonical = JSON.stringify({
      title: String(project.title || "").trim(),
      category: String(project.category || "").trim(),
      expectedDeadline: String(project.expectedDeadline || "").trim(),
      clarificationNotes: String(sr.clarificationNotes || "").trim(),
      requirements: reqs.map((r) => ({
        requirementId: r.requirementId,
        title: String(r.title || "").trim(),
        category: String(r.category || "").toUpperCase(),
        status: String(r.status || "").toUpperCase(),
        description: String(r.description || "").trim(),
        evidenceQuote: String(r.evidenceQuote || ""),
        explanation: String(r.explanation || "").trim(),
        clarificationAnswer: String(r.clarificationAnswer || "").trim()
      }))
    });
    return fnv1aHash(canonical);
  }

  function seedRequirementsFromAnalysis(analysis) {
    const rawReqs = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
    return rawReqs.map((r, idx) => ({
      requirementId: `REQ_${idx + 1}`,
      title: String(r.title || "").trim(),
      category: String(r.category || "OTHER").toUpperCase(),
      status: String(r.status || "UNCLEAR").toUpperCase(),
      description: String(r.description || "").trim(),
      evidenceQuote: String(r.evidenceQuote || ""),
      evidenceVerified: Boolean(r.evidenceVerified),
      explanation: String(r.explanation || "").trim(),
      clarificationAnswer: "",
      source: "AI"
    }));
  }

  function computeNonApprovedStatus(project, workingRequirements) {
    if (!project.analysis && (!workingRequirements || workingRequirements.length === 0)) {
      return "ANALYSIS_PENDING";
    }
    if (!workingRequirements || workingRequirements.length === 0) {
      return "NEEDS_CLARIFICATION";
    }
    const hasUnresolved = workingRequirements.some((r) => r.status !== "CONFIRMED");
    return hasUnresolved ? "NEEDS_CLARIFICATION" : "READY_FOR_APPROVAL";
  }

  function ensureScopeReview(project) {
    if (project.scopeReview && typeof project.scopeReview === "object") {
      if (!Array.isArray(project.scopeReview.workingRequirements)) {
        project.scopeReview.workingRequirements = [];
      }
      if (!project.scopeReview.status) {
        project.scopeReview.status = computeNonApprovedStatus(
          project,
          project.scopeReview.workingRequirements
        );
      }
      if (typeof project.scopeReview.scopeVersion !== "number") {
        project.scopeReview.scopeVersion = project.scopeReview.approvedSnapshot?.scopeVersion || 0;
      }
      if (typeof project.scopeReview.clarificationNotes !== "string") {
        project.scopeReview.clarificationNotes = "";
      }
      if (typeof project.scopeReview.invalidatedReason !== "string") {
        project.scopeReview.invalidatedReason = "";
      }
      return project.scopeReview;
    }

    const seededReqs = project.analysis ? seedRequirementsFromAnalysis(project.analysis) : [];
    const sr = {
      status: computeNonApprovedStatus(project, seededReqs),
      scopeVersion: 0,
      workingRequirements: seededReqs,
      clarificationNotes: "",
      approvedSnapshot: null,
      invalidatedReason: ""
    };
    project.scopeReview = sr;
    return sr;
  }

  function applyScopeMutation(project, reason) {
    const sr = ensureScopeReview(project);
    if (sr.status === "APPROVED" || sr.approvedSnapshot) {
      sr.approvedSnapshot = null;
      sr.invalidatedReason =
        reason || "Requirements were edited after approval. Review and re-approve scope before generating tasks.";
      if (project.taskPlan) {
        project.taskPlan.outdated = true;
      }
    }
    sr.status = computeNonApprovedStatus(project, sr.workingRequirements);
  }

  function nextRequirementId(workingRequirements) {
    let maxNum = 0;
    for (const r of workingRequirements) {
      const m = /^REQ_(\d+)$/.exec(String(r.requirementId || ""));
      if (m) {
        maxNum = Math.max(maxNum, Number(m[1]));
      }
    }
    return `REQ_${maxNum + 1}`;
  }

  function normalizeSubtasks(rawSubtasks) {
    if (!Array.isArray(rawSubtasks)) return [];
    return rawSubtasks
      .filter((s) => s && typeof s === "object" && String(s.title || "").trim())
      .map((s, idx) => ({
        subtaskId: String(s.subtaskId || `SUB_${idx + 1}`).trim(),
        title: String(s.title).trim(),
        completed: Boolean(s.completed)
      }));
  }

  function normalizeTaskRecord(t) {
    if (!t || typeof t !== "object") return t;
    const rawStatus = String(t.status || "NOT_STARTED").trim().toUpperCase();
    const status = ALL_TASK_STATUSES.includes(rawStatus) ? rawStatus : "NOT_STARTED";
    const hours = Number(t.estimatedHours) || 1;
    const aiHours = Number(t.aiSuggestedHours) || hours;
    return {
      taskId: String(t.taskId || ""),
      phaseId: String(t.phaseId || ""),
      title: String(t.title || "").trim(),
      description: String(t.description || "").trim(),
      priority: PRIORITIES.includes(String(t.priority || "").toUpperCase())
        ? String(t.priority).toUpperCase()
        : "MEDIUM",
      estimatedHours: hours,
      aiSuggestedHours: aiHours,
      dependencies: Array.isArray(t.dependencies) ? [...t.dependencies] : [],
      relatedRequirementIds: Array.isArray(t.relatedRequirementIds) ? [...t.relatedRequirementIds] : [],
      acceptanceCriteria: Array.isArray(t.acceptanceCriteria) ? [...t.acceptanceCriteria] : [],
      subtasks: normalizeSubtasks(t.subtasks),
      status
    };
  }

  function ensureTaskPlan(project) {
    if (!project || !project.taskPlan || typeof project.taskPlan !== "object") return null;
    if (!Array.isArray(project.taskPlan.phases)) project.taskPlan.phases = [];
    if (!Array.isArray(project.taskPlan.tasks)) project.taskPlan.tasks = [];
    project.taskPlan.tasks = project.taskPlan.tasks.map(normalizeTaskRecord);
    return project.taskPlan;
  }

  function nextSubtaskId(subtasks) {
    let maxNum = 0;
    for (const s of subtasks || []) {
      const m = /^SUB_(\d+)$/.exec(String(s.subtaskId || ""));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    return `SUB_${maxNum + 1}`;
  }

  function resolveDependenciesInternal(project, task) {
    const deps = Array.isArray(task?.dependencies) ? task.dependencies : [];
    if (!deps.length) {
      return { isBlocked: false, blockingTasks: [], totalDependencies: 0, completedDependencies: 0 };
    }
    const taskMap = new Map();
    const allTasks = project?.taskPlan?.tasks || [];
    for (const item of allTasks) {
      taskMap.set(item.taskId, item);
    }
    const blockingTasks = [];
    let completedDependencies = 0;
    for (const depId of deps) {
      const depTask = taskMap.get(depId);
      if (depTask && depTask.status === "COMPLETED") {
        completedDependencies++;
      } else {
        blockingTasks.push({
          taskId: depId,
          title: depTask ? depTask.title : depId,
          status: depTask ? depTask.status : "MISSING"
        });
      }
    }
    return {
      isBlocked: blockingTasks.length > 0,
      blockingTasks,
      totalDependencies: deps.length,
      completedDependencies
    };
  }

  const BriefReadyStore = {
    STATUSES: PROJECT_STATUSES,
    ACTIVE_STATUSES,
    CATEGORIES: PROJECT_CATEGORIES,
    SCOPE_STATUSES,
    REQUIREMENT_CATEGORIES,
    REQUIREMENT_STATUSES,
    PRIORITIES,
    TASK_STATUSES,
    ALL_TASK_STATUSES,

    listProjects() {
      const state = loadState();
      state.projects.forEach((p) => {
        ensureScopeReview(p);
        ensureTaskPlan(p);
      });
      return sortNewestFirst(state.projects);
    },

    getProject(id) {
      const state = loadState();
      const found = state.projects.find((p) => p.id === id) || null;
      if (found) {
        ensureScopeReview(found);
        ensureTaskPlan(found);
      }
      return found;
    },

    getCurrentScopeDigest(project) {
      if (!project) return "";
      const sr = ensureScopeReview(project);
      return computeScopeDigest(project, sr);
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
        updatedAt: now,
        scopeReview: {
          status: "ANALYSIS_PENDING",
          scopeVersion: 0,
          workingRequirements: [],
          clarificationNotes: "",
          approvedSnapshot: null,
          invalidatedReason: ""
        },
        taskPlan: null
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

      // Preserve raw AI analysis separately from editable working scope
      target.analysis = deepClone(analysis);
      const sr = ensureScopeReview(target);
      const hadApproval = sr.status === "APPROVED" || Boolean(sr.approvedSnapshot);

      sr.workingRequirements = seedRequirementsFromAnalysis(target.analysis);
      sr.approvedSnapshot = null;
      sr.invalidatedReason = hadApproval
        ? "Scope was refreshed from a new AI analysis. Review and re-approve before generating tasks."
        : "";
      sr.status = computeNonApprovedStatus(target, sr.workingRequirements);

      if (target.taskPlan) {
        target.taskPlan.outdated = true;
      }

      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    updateRequirement(projectId, requirementId, patch) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const sr = ensureScopeReview(target);
      const item = sr.workingRequirements.find((r) => r.requirementId === requirementId);
      if (!item) return null;

      if (patch.title !== undefined) item.title = String(patch.title).trim();
      if (patch.description !== undefined) item.description = String(patch.description).trim();
      if (patch.category !== undefined) {
        const cat = String(patch.category).trim().toUpperCase();
        if (REQUIREMENT_CATEGORIES.includes(cat)) item.category = cat;
      }
      if (patch.status !== undefined) {
        const st = String(patch.status).trim().toUpperCase();
        if (REQUIREMENT_STATUSES.includes(st)) item.status = st;
      }
      if (patch.evidenceQuote !== undefined) {
        const nextQuote = String(patch.evidenceQuote);
        item.evidenceQuote = nextQuote;
        item.evidenceVerified =
          item.status !== "MISSING" &&
          nextQuote.length > 0 &&
          target.originalRequest.includes(nextQuote);
      }
      if (patch.explanation !== undefined) item.explanation = String(patch.explanation).trim();
      if (patch.clarificationAnswer !== undefined) {
        item.clarificationAnswer = String(patch.clarificationAnswer).trim();
      }

      applyScopeMutation(target, `Requirement "${item.title}" was updated after approval.`);
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    addManualRequirement(projectId, payload) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const sr = ensureScopeReview(target);
      const reqId = nextRequirementId(sr.workingRequirements);
      const quote = payload.evidenceQuote ? String(payload.evidenceQuote) : "";
      const category = REQUIREMENT_CATEGORIES.includes(String(payload.category || "").toUpperCase())
        ? String(payload.category).toUpperCase()
        : "FEATURE";
      const status = REQUIREMENT_STATUSES.includes(String(payload.status || "").toUpperCase())
        ? String(payload.status).toUpperCase()
        : "CONFIRMED";

      sr.workingRequirements.push({
        requirementId: reqId,
        title: String(payload.title || "").trim(),
        category,
        status,
        description: String(payload.description || "").trim(),
        evidenceQuote: quote,
        evidenceVerified: quote.length > 0 && target.originalRequest.includes(quote),
        explanation: String(payload.explanation || "Added manually during freelancer scope review.").trim(),
        clarificationAnswer: String(payload.clarificationAnswer || "").trim(),
        source: "MANUAL"
      });

      applyScopeMutation(target, `Requirement "${String(payload.title || "").trim()}" was added after approval.`);
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    removeRequirement(projectId, requirementId) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const sr = ensureScopeReview(target);
      const before = sr.workingRequirements.length;
      sr.workingRequirements = sr.workingRequirements.filter((r) => r.requirementId !== requirementId);
      if (sr.workingRequirements.length === before) return target;

      applyScopeMutation(target, `Requirement ${requirementId} was removed after approval.`);
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    updateClarificationNotes(projectId, notes) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const sr = ensureScopeReview(target);
      const nextNotes = String(notes ?? "");
      if (sr.clarificationNotes === nextNotes) return target;

      sr.clarificationNotes = nextNotes;
      applyScopeMutation(target, "Clarification notes were updated after scope approval.");
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    approveProjectScope(projectId, options = {}) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const sr = ensureScopeReview(target);
      if (!sr.workingRequirements.length) {
        throw new Error("Add or extract at least one requirement before approving scope.");
      }

      const confirmedCount = sr.workingRequirements.filter((r) => r.status === "CONFIRMED").length;
      if (confirmedCount === 0) {
        throw new Error("At least one CONFIRMED requirement is required before approving project scope.");
      }

      const unresolvedCount = sr.workingRequirements.filter((r) => r.status !== "CONFIRMED").length;
      if (unresolvedCount > 0 && !options.acknowledgeUnresolved) {
        throw new Error("Acknowledge the remaining unclear or missing items before approving this scope.");
      }

      const approvedBy = String(options.approvedBy || state.settings.studioName || "Freelancer").trim();
      if (!approvedBy) {
        throw new Error("Approver name is required.");
      }

      const nextVersion = (sr.scopeVersion || 0) + 1;
      const now = new Date().toISOString();
      const digest = computeScopeDigest(target, sr);

      sr.scopeVersion = nextVersion;
      sr.status = "APPROVED";
      sr.invalidatedReason = "";
      sr.approvedSnapshot = {
        scopeVersion: nextVersion,
        approvedAt: now,
        approvedBy,
        approvalRole: "FREELANCER_INTERNAL",
        unresolvedCount,
        acknowledgedUnresolved: Boolean(options.acknowledgeUnresolved),
        clarificationNotes: sr.clarificationNotes,
        requirements: deepClone(sr.workingRequirements),
        digest
      };

      if (target.taskPlan && target.taskPlan.scopeVersion !== nextVersion) {
        target.taskPlan.outdated = true;
      }

      target.updatedAt = now;
      saveState(state);
      return target;
    },

    saveTaskPlan(projectId, planResponse) {
      if (!planResponse || typeof planResponse !== "object") {
        throw new Error("Task plan payload must be a valid object.");
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const sr = ensureScopeReview(target);
      const phases = Array.isArray(planResponse.phases) ? deepClone(planResponse.phases) : [];
      const tasks = Array.isArray(planResponse.tasks)
        ? planResponse.tasks.map((t) =>
            normalizeTaskRecord({
              ...t,
              aiSuggestedHours: Number(t.estimatedHours) || 1,
              subtasks: Array.isArray(t.subtasks)
                ? t.subtasks.map((s, idx) => ({
                    subtaskId: String(s.subtaskId || `SUB_${idx + 1}`).trim(),
                    title: String(s.title || "").trim(),
                    completed: Boolean(s.completed)
                  }))
                : [],
              status: ALL_TASK_STATUSES.includes(String(t.status || "").toUpperCase())
                ? String(t.status).toUpperCase()
                : "NOT_STARTED"
            })
          )
        : [];

      target.taskPlan = {
        planSummary: String(planResponse.planSummary || "").trim(),
        phases,
        tasks,
        planningNotes: Array.isArray(planResponse.planningNotes) ? [...planResponse.planningNotes] : [],
        scopeVersion: planResponse.scopeVersion || sr.scopeVersion || 1,
        model: planResponse.model || "gemini-4-hydrogen",
        generatedAt: planResponse.generatedAt || new Date().toISOString(),
        estimatesAreSuggestions: true,
        outdated: false
      };

      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    updateTask(projectId, taskId, patch) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target || !target.taskPlan || !Array.isArray(target.taskPlan.tasks)) return null;

      ensureTaskPlan(target);
      const task = target.taskPlan.tasks.find((t) => t.taskId === taskId);
      if (!task) return null;

      if (patch.title !== undefined && String(patch.title).trim()) {
        task.title = String(patch.title).trim();
      }
      if (patch.description !== undefined && String(patch.description).trim()) {
        task.description = String(patch.description).trim();
      }
      if (patch.priority !== undefined) {
        const p = String(patch.priority).trim().toUpperCase();
        if (PRIORITIES.includes(p)) task.priority = p;
      }
      if (patch.estimatedHours !== undefined) {
        const hrs = Number(patch.estimatedHours);
        if (Number.isFinite(hrs) && hrs > 0 && hrs <= 200) {
          task.estimatedHours = Math.round(hrs * 10) / 10;
        }
      }
      if (patch.status !== undefined) {
        const st = String(patch.status).trim().toUpperCase();
        if (ALL_TASK_STATUSES.includes(st)) task.status = st;
      }

      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    addSubtask(projectId, taskId, title) {
      const cleanTitle = String(title || "").trim();
      if (!cleanTitle) {
        throw new Error("Subtask title is required.");
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target || !target.taskPlan) return null;
      ensureTaskPlan(target);
      const task = target.taskPlan.tasks.find((t) => t.taskId === taskId);
      if (!task) return null;

      const subtask = {
        subtaskId: nextSubtaskId(task.subtasks),
        title: cleanTitle,
        completed: false
      };
      task.subtasks.push(subtask);
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    toggleSubtask(projectId, taskId, subtaskId) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target || !target.taskPlan) return null;
      ensureTaskPlan(target);
      const task = target.taskPlan.tasks.find((t) => t.taskId === taskId);
      if (!task) return null;
      const sub = task.subtasks.find((s) => s.subtaskId === subtaskId);
      if (!sub) return null;

      sub.completed = !sub.completed;
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    updateSubtask(projectId, taskId, subtaskId, patch) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target || !target.taskPlan) return null;
      ensureTaskPlan(target);
      const task = target.taskPlan.tasks.find((t) => t.taskId === taskId);
      if (!task) return null;
      const sub = task.subtasks.find((s) => s.subtaskId === subtaskId);
      if (!sub) return null;

      if (patch.title !== undefined && String(patch.title).trim()) {
        sub.title = String(patch.title).trim();
      }
      if (patch.completed !== undefined) {
        sub.completed = Boolean(patch.completed);
      }
      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    removeSubtask(projectId, taskId, subtaskId) {
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target || !target.taskPlan) return null;
      ensureTaskPlan(target);
      const task = target.taskPlan.tasks.find((t) => t.taskId === taskId);
      if (!task) return null;

      const before = task.subtasks.length;
      task.subtasks = task.subtasks.filter((s) => s.subtaskId !== subtaskId);
      if (task.subtasks.length === before) return target;

      target.updatedAt = new Date().toISOString();
      saveState(state);
      return target;
    },

    resolveTaskDependencies(projectOrId, task) {
      const project = typeof projectOrId === "string" ? this.getProject(projectOrId) : projectOrId;
      if (!project) {
        return { isBlocked: false, blockingTasks: [], totalDependencies: 0, completedDependencies: 0 };
      }
      ensureTaskPlan(project);
      return resolveDependenciesInternal(project, task);
    },

    getProjectProgress(projectOrId) {
      const project = typeof projectOrId === "string" ? this.getProject(projectOrId) : projectOrId;
      if (!project || !project.taskPlan || !Array.isArray(project.taskPlan.tasks) || project.taskPlan.tasks.length === 0) {
        return {
          hasTasks: false,
          totalTasks: 0,
          completedTasks: 0,
          inProgressTasks: 0,
          notStartedTasks: 0,
          legacyBlockedTasks: 0,
          blockedByDepsTasks: 0,
          totalHours: 0,
          completedHours: 0,
          remainingHours: 0,
          totalSubtasks: 0,
          completedSubtasks: 0,
          percentComplete: 0
        };
      }

      ensureTaskPlan(project);
      const tasks = project.taskPlan.tasks;
      let completedTasks = 0;
      let inProgressTasks = 0;
      let notStartedTasks = 0;
      let legacyBlockedTasks = 0;
      let blockedByDepsTasks = 0;
      let totalHours = 0;
      let completedHours = 0;
      let totalSubtasks = 0;
      let completedSubtasks = 0;

      for (const t of tasks) {
        const hrs = Number(t.estimatedHours) || 0;
        totalHours += hrs;
        if (t.status === "COMPLETED") {
          completedTasks++;
          completedHours += hrs;
        } else if (t.status === "IN_PROGRESS") {
          inProgressTasks++;
        } else if (t.status === "BLOCKED") {
          legacyBlockedTasks++;
        } else {
          notStartedTasks++;
        }

        if (t.status !== "COMPLETED" && resolveDependenciesInternal(project, t).isBlocked) {
          blockedByDepsTasks++;
        }

        const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
        totalSubtasks += subs.length;
        completedSubtasks += subs.filter((s) => s.completed).length;
      }

      const totalTasks = tasks.length;
      return {
        hasTasks: true,
        totalTasks,
        completedTasks,
        inProgressTasks,
        notStartedTasks,
        legacyBlockedTasks,
        blockedByDepsTasks,
        totalHours: Math.round(totalHours * 10) / 10,
        completedHours: Math.round(completedHours * 10) / 10,
        remainingHours: Math.round(Math.max(0, totalHours - completedHours) * 10) / 10,
        totalSubtasks,
        completedSubtasks,
        percentComplete: Math.round((completedTasks / totalTasks) * 100)
      };
    },

    listAllTasks() {
      const projects = this.listProjects();
      const groups = [];
      for (const p of projects) {
        if (!p.taskPlan || !Array.isArray(p.taskPlan.tasks) || p.taskPlan.tasks.length === 0) continue;
        const phaseMap = new Map();
        (p.taskPlan.phases || []).forEach((ph) => phaseMap.set(ph.phaseId, ph));
        groups.push({
          project: p,
          taskPlan: p.taskPlan,
          phaseMap
        });
      }
      return groups;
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
        workingDays: Array.isArray(nextSettings.workingDays) ? nextSettings.workingDays : DEFAULT_SETTINGS.workingDays,
        blockedDates:
          nextSettings.blockedDates !== undefined
            ? sanitizeBlockedDates(nextSettings.blockedDates)
            : sanitizeBlockedDates(state.settings.blockedDates),
        intakeAnalyticsConsent:
          nextSettings.intakeAnalyticsConsent !== undefined
            ? Boolean(nextSettings.intakeAnalyticsConsent)
            : Boolean(state.settings.intakeAnalyticsConsent)
      });
      saveState(state);
      return state.settings;
    },

    /* =========================================================
       LAYER 4 — CLIENT FEEDBACK & MARKETING INTELLIGENCE
       ========================================================= */
    saveClientFeedback(projectId, payload) {
      const rating = Math.round(Number(payload?.rating) || 0);
      if (rating < 1 || rating > 5) {
        throw new Error("Rating must be between 1 and 5.");
      }
      const feedbackText = String(payload?.feedbackText || "").trim();
      if (!feedbackText) {
        throw new Error("Written client feedback is required.");
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const consent = Boolean(payload?.publicTestimonialConsent);
      const now = new Date().toISOString();
      target.feedbackRecord = {
        rating,
        feedbackText,
        publicTestimonialConsent: consent,
        consentUpdatedAt: now,
        submittedAt: target.feedbackRecord?.submittedAt || now,
        updatedAt: now
      };

      if (target.marketingReview && !consent) {
        target.marketingReview.reviewed = Object.assign({}, target.marketingReview.reviewed, {
          testimonial: false
        });
      }

      target.updatedAt = now;
      saveState(state);
      return target;
    },

    saveFeedbackIntelligence(projectId, aiResponse) {
      if (!aiResponse || typeof aiResponse !== "object" || !aiResponse.marketingDrafts) {
        throw new Error("Invalid feedback intelligence payload.");
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return null;

      const now = new Date().toISOString();
      target.feedbackAnalysis = deepClone(aiResponse);
      const drafts = aiResponse.marketingDrafts;
      target.marketingReview = {
        drafts: {
          linkedinPost: String(drafts.linkedinPost || "").trim(),
          socialCaption: String(drafts.socialCaption || "").trim(),
          portfolioDescription: String(drafts.portfolioDescription || "").trim(),
          testimonialQuote: String(drafts.testimonialQuote || "").trim(),
          caseStudySummary: String(drafts.caseStudySummary || "").trim()
        },
        reviewed: {
          linkedin: false,
          social: false,
          portfolio: false,
          testimonial: false,
          caseStudy: false
        },
        updatedAt: now
      };

      target.updatedAt = now;
      saveState(state);
      return target;
    },

    updateMarketingDraft(projectId, assetKey, patch) {
      const meta = MARKETING_ASSET_MAP[assetKey];
      if (!meta) {
        throw new Error(`Unsupported marketing asset key: ${assetKey}`);
      }
      const state = loadState();
      const target = state.projects.find((p) => p.id === projectId);
      if (!target || !target.marketingReview) return null;

      const review = target.marketingReview;
      review.drafts = review.drafts || {};
      review.reviewed = review.reviewed || {};

      if (patch.text !== undefined) {
        const cleanText = String(patch.text || "").trim();
        if (!cleanText) {
          throw new Error(`${meta.label} draft cannot be empty.`);
        }
        if (cleanText !== review.drafts[meta.draftField]) {
          review.drafts[meta.draftField] = cleanText;
          if (patch.reviewed === undefined) {
            review.reviewed[assetKey] = false;
          }
        }
      }

      if (patch.reviewed !== undefined) {
        const wantReviewed = Boolean(patch.reviewed);
        if (assetKey === "testimonial" && wantReviewed && !target.feedbackRecord?.publicTestimonialConsent) {
          throw new Error("Explicit client consent must be recorded before approving a public testimonial.");
        }
        review.reviewed[assetKey] = wantReviewed;
      }

      const now = new Date().toISOString();
      review.updatedAt = now;
      target.updatedAt = now;
      saveState(state);
      return target;
    },

    getFeedbackGrowthSummary() {
      const projects = loadState().projects;
      const completed = projects.filter((p) => p.status === "Completed");
      const withFeedback = completed.filter((p) => p.feedbackRecord && p.feedbackRecord.feedbackText);
      const analysed = withFeedback.filter((p) => p.feedbackAnalysis);

      let ratingSum = 0;
      let reviewedAssets = 0;
      let totalAssets = 0;
      let readyTestimonials = 0;
      const improvements = [];

      for (const p of withFeedback) {
        ratingSum += Number(p.feedbackRecord.rating) || 0;
        if (p.marketingReview && p.marketingReview.reviewed) {
          const rev = p.marketingReview.reviewed;
          for (const key of Object.keys(MARKETING_ASSET_MAP)) {
            totalAssets++;
            if (rev[key]) reviewedAssets++;
          }
          if (rev.testimonial && p.feedbackRecord.publicTestimonialConsent) {
            readyTestimonials++;
          }
        }
        if (p.feedbackAnalysis && Array.isArray(p.feedbackAnalysis.improvementSuggestions)) {
          for (const s of p.feedbackAnalysis.improvementSuggestions.slice(0, 2)) {
            improvements.push({
              projectId: p.id,
              projectTitle: p.title,
              title: s.title,
              priority: s.priority || "MEDIUM",
              action: s.action
            });
          }
        }
      }

      return {
        completedCount: completed.length,
        feedbackCount: withFeedback.length,
        analysedCount: analysed.length,
        averageRating: withFeedback.length ? Math.round((ratingSum / withFeedback.length) * 10) / 10 : 0,
        reviewedAssets,
        totalAssets,
        readyTestimonials,
        topImprovements: improvements.slice(0, 4)
      };
    },

    /* =========================================================
       LAYER 5 — CONSENT-BASED CLIENT INTAKE BEHAVIOUR ANALYTICS
       ========================================================= */
    setIntakeAnalyticsConsent(enabled) {
      const state = loadState();
      state.settings.intakeAnalyticsConsent = Boolean(enabled);
      saveState(state);
      return state.settings;
    },

    recordIntakeEvent(eventType, details = {}) {
      const state = loadState();
      if (!state.settings.intakeAnalyticsConsent) {
        return { recorded: false, reason: "CONSENT_NOT_GRANTED" };
      }

      const analytics = state.intakeAnalytics || createEmptyAnalytics();
      const now = new Date().toISOString();

      if (eventType === "started") {
        analytics.startedCount++;
      } else if (eventType === "resumed") {
        analytics.resumedCount++;
      } else if (eventType === "abandoned" || eventType === "submitted") {
        if (eventType === "abandoned") {
          analytics.abandonedCount++;
        } else {
          analytics.submittedCount++;
          const cat = String(details.category || "").trim();
          if (PROJECT_CATEGORIES.includes(cat)) {
            analytics.categorySelections[cat] = (analytics.categorySelections[cat] || 0) + 1;
          }
          if (details.fields?.expectedDeadline) {
            analytics.deadlineProvidedOnSubmit++;
          } else {
            analytics.deadlineSkippedOnSubmit++;
          }
          if (details.fields?.additionalContext) {
            analytics.contextProvidedOnSubmit++;
          } else {
            analytics.contextSkippedOnSubmit++;
          }
        }

        const fields = details.fields || {};
        let completedInEvent = 0;
        for (const f of TRACKED_INTAKE_FIELDS) {
          if (fields[f.key]) {
            analytics.fieldStats[f.key].completed++;
            completedInEvent++;
          } else {
            analytics.fieldStats[f.key].skipped++;
          }
        }
        analytics.totalSectionsCompleted += completedInEvent;
      }

      analytics.lastUpdatedAt = now;
      state.intakeAnalytics = analytics;
      saveState(state);
      return { recorded: true };
    },

    resetIntakeAnalytics() {
      const state = loadState();
      state.intakeAnalytics = createEmptyAnalytics();
      saveState(state);
      return state.intakeAnalytics;
    },

    getIntakeBehaviourInsights() {
      const state = loadState();
      const consent = Boolean(state.settings.intakeAnalyticsConsent);
      const a = state.intakeAnalytics || createEmptyAnalytics();
      const projects = state.projects || [];

      const totalSessions = Math.max(a.startedCount, a.submittedCount + a.abandonedCount);
      const completionRate = totalSessions > 0 ? Math.round((a.submittedCount / totalSessions) * 100) : 0;
      const abandonmentRate = totalSessions > 0 ? Math.round((a.abandonedCount / totalSessions) * 100) : 0;

      const fieldBreakdown = TRACKED_INTAKE_FIELDS.map((f) => {
        const st = a.fieldStats[f.key] || { completed: 0, skipped: 0 };
        const total = st.completed + st.skipped;
        const skipRate = total > 0 ? Math.round((st.skipped / total) * 100) : 0;
        return {
          key: f.key,
          label: f.label,
          required: f.required,
          completed: st.completed,
          skipped: st.skipped,
          total,
          skipRate
        };
      }).sort((x, y) => y.skipRate - x.skipRate || y.skipped - x.skipped);

      const frictionSuggestions = [];
      if (a.abandonedCount > 0 && abandonmentRate >= 25) {
        frictionSuggestions.push({
          title: "Reduce early intake drop-off",
          detail: `${abandonmentRate}% of tracked intake sessions were abandoned before submission. Consider simplifying initial prompts or highlighting that optional fields can wait until scoping.`
        });
      }
      const deadlineStat = fieldBreakdown.find((f) => f.key === "expectedDeadline");
      if (deadlineStat && deadlineStat.total > 0 && deadlineStat.skipRate >= 50) {
        frictionSuggestions.push({
          title: "Clarify timeline expectations",
          detail: `Expected Deadline was left blank in ${deadlineStat.skipRate}% of tracked sessions. Offering quick timeline presets (e.g. 2 weeks / 1 month / flexible) can reduce vague "ASAP" requests.`
        });
      }
      const contextStat = fieldBreakdown.find((f) => f.key === "additionalContext");
      if (contextStat && contextStat.total > 0 && contextStat.skipRate >= 50) {
        frictionSuggestions.push({
          title: "Prompt for practical kickoff context",
          detail: `Additional Context was skipped ${contextStat.skipRate}% of the time. Prompt specifically for existing links, brand assets, or stakeholder availability.`
        });
      }
      if (a.resumedCount > 0) {
        frictionSuggestions.push({
          title: "Multi-step draft saving adds value",
          detail: `${a.resumedCount} client intake session(s) resumed after pausing mid-form; preserving partial draft fields prevented lost requests.`
        });
      }

      // Explicit non-PII client preferences derived strictly from selected categories & structured project fields
      const categoryCounts = {};
      let explicitDeadlineProjects = 0;
      let explicitContextProjects = 0;
      for (const p of projects) {
        if (p.category) {
          categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
        }
        if (p.expectedDeadline && String(p.expectedDeadline).trim()) explicitDeadlineProjects++;
        if (p.additionalContext && String(p.additionalContext).trim()) explicitContextProjects++;
      }

      const topCategories = Object.entries(categoryCounts)
        .sort((x, y) => y[1] - x[1])
        .map(([category, count]) => ({
          category,
          count,
          sharePercent: projects.length ? Math.round((count / projects.length) * 100) : 0
        }));

      return {
        consentEnabled: consent,
        analytics: a,
        totalSessions,
        completionRate,
        abandonmentRate,
        fieldBreakdown,
        frictionSuggestions,
        preferences: {
          projectCount: projects.length,
          topCategories,
          explicitDeadlineRate: projects.length
            ? Math.round((explicitDeadlineProjects / projects.length) * 100)
            : 0,
          additionalContextRate: projects.length
            ? Math.round((explicitContextProjects / projects.length) * 100)
            : 0
        }
      };
    },

    buildScheduleRequestPayload(planningStartDate) {
      const state = loadState();
      const start =
        planningStartDate && /^\d{4}-\d{2}-\d{2}$/.test(String(planningStartDate).trim())
          ? String(planningStartDate).trim()
          : new Date().toISOString().slice(0, 10);

      const projectsPayload = sortNewestFirst(state.projects)
        .filter((p) => p.taskPlan && Array.isArray(p.taskPlan.tasks) && p.taskPlan.tasks.length > 0)
        .map((p) => {
          ensureTaskPlan(p);
          return {
            projectId: p.id,
            projectTitle: p.title,
            projectStatus: p.status,
            expectedDeadline: String(p.expectedDeadline || "").trim(),
            tasks: p.taskPlan.tasks.map((t) => ({
              taskId: t.taskId,
              phaseId: t.phaseId,
              title: t.title,
              priority: t.priority,
              estimatedHours: Number(t.estimatedHours) || 1,
              status: t.status,
              dependencies: Array.isArray(t.dependencies) ? [...t.dependencies] : []
            }))
          };
        });

      return {
        planningStartDate: start,
        weeklyCapacityHours: Number(state.settings.weeklyCapacityHours) || DEFAULT_SETTINGS.weeklyCapacityHours,
        workingDays: Array.isArray(state.settings.workingDays) && state.settings.workingDays.length
          ? [...state.settings.workingDays]
          : [...DEFAULT_SETTINGS.workingDays],
        blockedDates: sanitizeBlockedDates(state.settings.blockedDates),
        projects: projectsPayload
      };
    },

    getScheduleInputFingerprint(planningStartDate) {
      const payload = this.buildScheduleRequestPayload(planningStartDate || "1970-01-01");
      // Exclude planningStartDate when caller omits it so same-day staleness tracks availability/task/deadline edits cleanly.
      if (!planningStartDate) {
        delete payload.planningStartDate;
      }
      return fnv1aHash(JSON.stringify(payload));
    },

    saveScheduleResult(scheduleResponse, planningStartDate) {
      if (!scheduleResponse || typeof scheduleResponse !== "object") {
        throw new Error("Schedule response payload must be a valid object.");
      }
      const state = loadState();
      state.scheduleSnapshot = {
        response: deepClone(scheduleResponse),
        inputFingerprint: this.getScheduleInputFingerprint(),
        planningStartDate: String(scheduleResponse.planningStartDate || planningStartDate || ""),
        savedAt: new Date().toISOString()
      };
      saveState(state);
      return this.getScheduleResult();
    },

    getScheduleResult() {
      const state = loadState();
      const snap = state.scheduleSnapshot;
      if (!snap || !snap.response) return null;
      const currentFingerprint = this.getScheduleInputFingerprint();
      const isStale = snap.inputFingerprint !== currentFingerprint;
      return {
        response: snap.response,
        savedAt: snap.savedAt,
        planningStartDate: snap.planningStartDate || snap.response.planningStartDate || "",
        isStale
      };
    },

    clearScheduleResult() {
      const state = loadState();
      state.scheduleSnapshot = null;
      saveState(state);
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
          updatedAt: iso(1),
          analysis: {
            projectSummary: "Design wireframes and a clickable prototype for a lightweight B2B wholesale buyer portal.",
            requirements: [
              {
                title: "Buyer Self-Service Order & Invoice Actions",
                category: "FEATURE",
                description: "Wholesale buyers must be able to view order status, download invoices, and submit reorders without support intervention.",
                status: "CONFIRMED",
                evidenceQuote: "view order status, download invoices, and submit reorders",
                evidenceVerified: true,
                explanation: "Explicitly listed as the three core self-service capabilities."
              },
              {
                title: "Wireframes and Clickable Prototype Deliverable",
                category: "DELIVERABLE",
                description: "Deliver wireframes and an interactive clickable prototype ahead of the engineering sprint.",
                status: "CONFIRMED",
                evidenceQuote: "wireframes and a clickable prototype",
                evidenceVerified: true,
                explanation: "Concrete UX deliverables required before engineering implementation."
              }
            ],
            clarificationQuestions: [],
            analysisNotes: "Core deliverables and buyer workflows are confirmed for UX scoping.",
            analyzedAt: iso(3),
            model: "gemini-4-hydrogen"
          },
          scopeReview: {
            status: "APPROVED",
            scopeVersion: 1,
            clarificationNotes: "Confirmed warehouse tablet responsiveness as primary viewport before sprint handoff.",
            invalidatedReason: "",
            workingRequirements: [
              {
                requirementId: "REQ_1",
                title: "Buyer Self-Service Order & Invoice Actions",
                category: "FEATURE",
                status: "CONFIRMED",
                description: "Wholesale buyers must be able to view order status, download invoices, and submit reorders without support intervention.",
                evidenceQuote: "view order status, download invoices, and submit reorders",
                evidenceVerified: true,
                explanation: "Explicitly listed as the three core self-service capabilities.",
                clarificationAnswer: "",
                source: "AI"
              },
              {
                requirementId: "REQ_2",
                title: "Wireframes and Clickable Prototype Deliverable",
                category: "DELIVERABLE",
                status: "CONFIRMED",
                description: "Deliver wireframes and an interactive clickable prototype ahead of the engineering sprint.",
                evidenceQuote: "wireframes and a clickable prototype",
                evidenceVerified: true,
                explanation: "Concrete UX deliverables required before engineering implementation.",
                clarificationAnswer: "",
                source: "AI"
              }
            ],
            approvedSnapshot: null
          },
          taskPlan: {
            planSummary: "Two-phase UX execution moving from wholesale buyer workflow mapping into tablet-ready wireframes and a clickable sprint prototype.",
            phases: [
              {
                phaseId: "PHASE_1",
                phaseName: "Discovery & Architecture",
                description: "Information architecture and wholesale buyer workflow mapping."
              },
              {
                phaseId: "PHASE_2",
                phaseName: "Wireframes & Prototype",
                description: "Low-fidelity wireframes and clickable engineering sprint handoff."
              }
            ],
            tasks: [
              {
                taskId: "TASK_1",
                phaseId: "PHASE_1",
                title: "Map wholesale buyer order & reorder flows",
                description: "Document buyer states for viewing order status, downloading PDF invoices, and submitting repeat orders.",
                priority: "HIGH",
                estimatedHours: 4,
                aiSuggestedHours: 4,
                dependencies: [],
                relatedRequirementIds: ["REQ_1"],
                acceptanceCriteria: [
                  "User flow covers status lookup, invoice retrieval, and reorder submission.",
                  "Edge cases for partial shipments are documented."
                ],
                subtasks: [
                  { subtaskId: "SUB_1", title: "Audit current PDF invoice email format", completed: true },
                  { subtaskId: "SUB_2", title: "Sketch reorder & status screen states", completed: false }
                ],
                status: "IN_PROGRESS",
                updatedAt: iso(1)
              },
              {
                taskId: "TASK_2",
                phaseId: "PHASE_2",
                title: "Design tablet-friendly portal wireframes",
                description: "Create low-fidelity wireframes for order tracking, invoice downloads, and reorder actions sized for warehouse tablets.",
                priority: "HIGH",
                estimatedHours: 6,
                aiSuggestedHours: 6,
                dependencies: ["TASK_1"],
                relatedRequirementIds: ["REQ_1", "REQ_2"],
                acceptanceCriteria: [
                  "All three buyer actions fit cleanly on tablet viewports.",
                  "Navigation supports quick repeat ordering."
                ],
                subtasks: [
                  { subtaskId: "SUB_1", title: "Draft order status & invoice list view", completed: false },
                  { subtaskId: "SUB_2", title: "Draft one-click reorder confirmation drawer", completed: false }
                ],
                status: "NOT_STARTED",
                updatedAt: iso(1)
              },
              {
                taskId: "TASK_3",
                phaseId: "PHASE_2",
                title: "Build clickable prototype for engineering sprint",
                description: "Connect approved wireframes into an interactive click-through prototype ready for React + Spring Boot sprint handoff.",
                priority: "MEDIUM",
                estimatedHours: 5,
                aiSuggestedHours: 5,
                dependencies: ["TASK_2"],
                relatedRequirementIds: ["REQ_2"],
                acceptanceCriteria: [
                  "Buyers can navigate from order status to invoice download and reorder.",
                  "Interactive hotspots match sprint handoff notes."
                ],
                subtasks: [],
                status: "NOT_STARTED",
                updatedAt: iso(1)
              }
            ],
            planningNotes: ["Focus tablet layout density on warehouse manager workflows."],
            scopeVersion: 1,
            model: "gemini-4-hydrogen",
            generatedAt: iso(2),
            estimatesAreSuggestions: true,
            outdated: false
          }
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
          updatedAt: iso(3),
          feedbackRecord: {
            rating: 5,
            feedbackText:
              "The wholesale pitch deck and cafe onboarding guide gave our sales team clear talking points from day one. We only wished we had aligned on tone examples earlier during week one.",
            publicTestimonialConsent: false,
            consentUpdatedAt: iso(2),
            submittedAt: iso(2),
            updatedAt: iso(2)
          }
        }
      ];

      const demo2 = demos[1];
      demo2.scopeReview.approvedSnapshot = {
        scopeVersion: 1,
        approvedAt: iso(2.5),
        approvedBy: state.settings?.studioName || DEFAULT_SETTINGS.studioName,
        approvalRole: "FREELANCER_INTERNAL",
        unresolvedCount: 0,
        acknowledgedUnresolved: false,
        clarificationNotes: demo2.scopeReview.clarificationNotes,
        requirements: deepClone(demo2.scopeReview.workingRequirements),
        digest: computeScopeDigest(demo2, demo2.scopeReview)
      };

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
