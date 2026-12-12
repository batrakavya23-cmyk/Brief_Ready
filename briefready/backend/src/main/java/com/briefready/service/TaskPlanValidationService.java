package com.briefready.service;

import com.briefready.dto.ApprovedRequirementDto;
import com.briefready.dto.SubtaskDto;
import com.briefready.dto.TaskItemDto;
import com.briefready.dto.TaskPhaseDto;
import com.briefready.dto.TaskPlanResponse;
import com.briefready.exception.InvalidModelOutputException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class TaskPlanValidationService {

    public static final double MAX_TASK_HOURS = 200.0;
    private static final Set<String> ALLOWED_PRIORITIES = Set.of("HIGH", "MEDIUM", "LOW");

    private final ObjectMapper objectMapper;

    public TaskPlanValidationService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public TaskPlanResponse parseAndValidate(String rawJson, List<ApprovedRequirementDto> approvedRequirements) {
        if (rawJson == null || rawJson.isBlank()) {
            throw new InvalidModelOutputException("Gemini returned an empty task plan response.");
        }

        TaskPlanResponse parsed;
        try {
            parsed = objectMapper.readValue(rawJson, TaskPlanResponse.class);
        } catch (JsonProcessingException ex) {
            throw new InvalidModelOutputException("Gemini output could not be parsed as the expected task plan JSON.");
        }

        return validate(parsed, approvedRequirements);
    }

    public TaskPlanResponse validate(TaskPlanResponse parsed, List<ApprovedRequirementDto> approvedRequirements) {
        if (parsed == null) {
            throw new InvalidModelOutputException("Gemini returned an empty task plan payload.");
        }
        if (isBlank(parsed.getPlanSummary())) {
            throw new InvalidModelOutputException("Task plan is missing planSummary.");
        }
        if (parsed.getPhases() == null || parsed.getPhases().isEmpty()) {
            throw new InvalidModelOutputException("Task plan did not include any phases.");
        }
        if (parsed.getTasks() == null || parsed.getTasks().isEmpty()) {
            throw new InvalidModelOutputException("Task plan did not include any tasks.");
        }

        Set<String> approvedReqIds = approvedRequirements.stream()
                .map(ApprovedRequirementDto::getRequirementId)
                .map(String::trim)
                .collect(Collectors.toSet());

        // Validate phases
        Set<String> phaseIds = new HashSet<>();
        List<TaskPhaseDto> validatedPhases = new ArrayList<>(parsed.getPhases().size());
        for (int i = 0; i < parsed.getPhases().size(); i++) {
            TaskPhaseDto phase = parsed.getPhases().get(i);
            if (phase == null || isBlank(phase.getPhaseId()) || isBlank(phase.getPhaseName()) || isBlank(phase.getDescription())) {
                throw new InvalidModelOutputException("Phase at index " + i + " is missing required fields.");
            }
            String pid = phase.getPhaseId().trim();
            if (!phaseIds.add(pid)) {
                throw new InvalidModelOutputException("Duplicate phaseId detected: " + pid);
            }
            validatedPhases.add(new TaskPhaseDto(pid, phase.getPhaseName().trim(), phase.getDescription().trim()));
        }

        // First pass over tasks: required fields, unique taskIds, phase existence, hours, priority, reqIds
        Set<String> taskIds = new HashSet<>();
        List<TaskItemDto> validatedTasks = new ArrayList<>(parsed.getTasks().size());
        for (int i = 0; i < parsed.getTasks().size(); i++) {
            TaskItemDto t = parsed.getTasks().get(i);
            if (t == null) {
                throw new InvalidModelOutputException("Task at index " + i + " is null.");
            }
            if (isBlank(t.getTaskId()) || isBlank(t.getPhaseId()) || isBlank(t.getTitle()) || isBlank(t.getDescription())) {
                throw new InvalidModelOutputException("Task at index " + i + " is missing required fields.");
            }

            String taskId = t.getTaskId().trim();
            if (!taskIds.add(taskId)) {
                throw new InvalidModelOutputException("Duplicate taskId detected: " + taskId);
            }

            String phaseId = t.getPhaseId().trim();
            if (!phaseIds.contains(phaseId)) {
                throw new InvalidModelOutputException("Task " + taskId + " references unknown phaseId: " + phaseId);
            }

            if (isBlank(t.getPriority())) {
                throw new InvalidModelOutputException("Task " + taskId + " is missing priority.");
            }
            String priority = t.getPriority().trim().toUpperCase(Locale.ROOT);
            if (!ALLOWED_PRIORITIES.contains(priority)) {
                throw new InvalidModelOutputException("Task " + taskId + " has invalid priority: " + priority);
            }

            Double hours = t.getEstimatedHours();
            if (hours == null || hours.isNaN() || hours.isInfinite() || hours <= 0.0 || hours > MAX_TASK_HOURS) {
                throw new InvalidModelOutputException(
                        "Task " + taskId + " has invalid estimatedHours (must be > 0 and <= " + MAX_TASK_HOURS + ")."
                );
            }

            if (t.getRelatedRequirementIds() == null || t.getRelatedRequirementIds().isEmpty()) {
                throw new InvalidModelOutputException("Task " + taskId + " must reference at least one approved requirement ID.");
            }
            List<String> cleanReqIds = new ArrayList<>(t.getRelatedRequirementIds().size());
            for (String reqId : t.getRelatedRequirementIds()) {
                if (isBlank(reqId) || !approvedReqIds.contains(reqId.trim())) {
                    throw new InvalidModelOutputException(
                            "Task " + taskId + " references unknown or unapproved requirement ID: " + reqId
                    );
                }
                cleanReqIds.add(reqId.trim());
            }

            if (t.getAcceptanceCriteria() == null || t.getAcceptanceCriteria().isEmpty()) {
                throw new InvalidModelOutputException("Task " + taskId + " must include acceptanceCriteria.");
            }
            List<String> cleanCriteria = new ArrayList<>(t.getAcceptanceCriteria().size());
            for (String criterion : t.getAcceptanceCriteria()) {
                if (isBlank(criterion)) {
                    throw new InvalidModelOutputException("Task " + taskId + " contains a blank acceptance criterion.");
                }
                cleanCriteria.add(criterion.trim());
            }

            List<String> cleanDeps = new ArrayList<>();
            if (t.getDependencies() != null) {
                for (String dep : t.getDependencies()) {
                    if (isBlank(dep)) {
                        throw new InvalidModelOutputException("Task " + taskId + " contains a blank dependency ID.");
                    }
                    cleanDeps.add(dep.trim());
                }
            }

            List<SubtaskDto> cleanSubtasks = new ArrayList<>();
            if (t.getSubtasks() != null) {
                Set<String> subtaskIds = new HashSet<>();
                for (int si = 0; si < t.getSubtasks().size(); si++) {
                    SubtaskDto sub = t.getSubtasks().get(si);
                    if (sub == null || isBlank(sub.getSubtaskId()) || isBlank(sub.getTitle())) {
                        throw new InvalidModelOutputException(
                                "Subtask at index " + si + " in task " + taskId + " is missing subtaskId or title."
                        );
                    }
                    String sid = sub.getSubtaskId().trim();
                    if (!subtaskIds.add(sid)) {
                        throw new InvalidModelOutputException(
                                "Duplicate subtaskId '" + sid + "' detected in task " + taskId + "."
                        );
                    }
                    cleanSubtasks.add(new SubtaskDto(sid, sub.getTitle().trim()));
                }
            }

            TaskItemDto cleanTask = new TaskItemDto();
            cleanTask.setTaskId(taskId);
            cleanTask.setPhaseId(phaseId);
            cleanTask.setTitle(t.getTitle().trim());
            cleanTask.setDescription(t.getDescription().trim());
            cleanTask.setPriority(priority);
            cleanTask.setEstimatedHours(hours);
            cleanTask.setDependencies(cleanDeps);
            cleanTask.setRelatedRequirementIds(cleanReqIds);
            cleanTask.setAcceptanceCriteria(cleanCriteria);
            cleanTask.setSubtasks(cleanSubtasks);
            validatedTasks.add(cleanTask);
        }

        // Second pass: validate dependencies exist, no self-dependencies, and no cycles
        Map<String, List<String>> graph = new HashMap<>();
        for (TaskItemDto task : validatedTasks) {
            for (String dep : task.getDependencies()) {
                if (dep.equals(task.getTaskId())) {
                    throw new InvalidModelOutputException("Task " + task.getTaskId() + " cannot depend on itself.");
                }
                if (!taskIds.contains(dep)) {
                    throw new InvalidModelOutputException(
                            "Task " + task.getTaskId() + " depends on non-existent taskId: " + dep
                    );
                }
            }
            graph.put(task.getTaskId(), task.getDependencies());
        }

        detectCycles(graph);

        List<String> cleanNotes = new ArrayList<>();
        if (parsed.getPlanningNotes() != null) {
            for (String note : parsed.getPlanningNotes()) {
                if (!isBlank(note)) {
                    cleanNotes.add(note.trim());
                }
            }
        }

        TaskPlanResponse result = new TaskPlanResponse();
        result.setPlanSummary(parsed.getPlanSummary().trim());
        result.setPhases(validatedPhases);
        result.setTasks(validatedTasks);
        result.setPlanningNotes(cleanNotes);
        result.setEstimatesAreSuggestions(true);
        return result;
    }

    private void detectCycles(Map<String, List<String>> graph) {
        // 0 = unvisited, 1 = visiting, 2 = visited
        Map<String, Integer> state = new HashMap<>();
        for (String taskId : graph.keySet()) {
            if (state.getOrDefault(taskId, 0) == 0) {
                dfs(taskId, graph, state);
            }
        }
    }

    private void dfs(String node, Map<String, List<String>> graph, Map<String, Integer> state) {
        state.put(node, 1);
        for (String dep : graph.getOrDefault(node, List.of())) {
            int depState = state.getOrDefault(dep, 0);
            if (depState == 1) {
                throw new InvalidModelOutputException(
                        "Circular task dependency detected involving " + node + " and " + dep + "."
                );
            }
            if (depState == 0) {
                dfs(dep, graph, state);
            }
        }
        state.put(node, 2);
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }
}
