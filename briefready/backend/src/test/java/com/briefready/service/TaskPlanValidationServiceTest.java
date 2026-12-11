package com.briefready.service;

import com.briefready.dto.ApprovedRequirementDto;
import com.briefready.dto.TaskPlanResponse;
import com.briefready.exception.InvalidModelOutputException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class TaskPlanValidationServiceTest {

    private final TaskPlanValidationService service = new TaskPlanValidationService(new ObjectMapper());

    private List<ApprovedRequirementDto> sampleApprovedRequirements() {
        ApprovedRequirementDto r1 = new ApprovedRequirementDto();
        r1.setRequirementId("REQ_1");
        r1.setTitle("Named core pages");
        r1.setCategory("DELIVERABLE");
        r1.setDescription("Build Home, About, Projects, and Contact pages.");
        r1.setStatus("CONFIRMED");

        ApprovedRequirementDto r2 = new ApprovedRequirementDto();
        r2.setRequirementId("REQ_2");
        r2.setTitle("Contact form");
        r2.setCategory("FEATURE");
        r2.setDescription("Add an interactive contact form.");
        r2.setStatus("CONFIRMED");

        return List.of(r1, r2);
    }

    @Test
    void validatesCleanPlanWithValidDependenciesAndReferences() {
        String json = """
                {
                  "planSummary": "Two-phase portfolio build.",
                  "phases": [
                    { "phaseId": "PHASE_1", "phaseName": "Planning and Design", "description": "Wireframes and visual layout." },
                    { "phaseId": "PHASE_2", "phaseName": "Build and QA", "description": "Implement pages and contact form." }
                  ],
                  "tasks": [
                    {
                      "taskId": "TASK_1",
                      "phaseId": "PHASE_1",
                      "title": "Design page wireframes",
                      "description": "Draft layout for Home, About, Projects, and Contact.",
                      "priority": "HIGH",
                      "estimatedHours": 4,
                      "dependencies": [],
                      "relatedRequirementIds": ["REQ_1"],
                      "acceptanceCriteria": ["Wireframes cover all four named pages."]
                    },
                    {
                      "taskId": "TASK_2",
                      "phaseId": "PHASE_2",
                      "title": "Implement contact form",
                      "description": "Build accessible contact form with validation.",
                      "priority": "MEDIUM",
                      "estimatedHours": 3.5,
                      "dependencies": ["TASK_1"],
                      "relatedRequirementIds": ["REQ_2"],
                      "acceptanceCriteria": ["Required fields validate cleanly."]
                    }
                  ],
                  "planningNotes": ["Confirm visual references before styling polish."]
                }
                """;

        TaskPlanResponse res = service.parseAndValidate(json, sampleApprovedRequirements());
        assertEquals(2, res.getPhases().size());
        assertEquals(2, res.getTasks().size());
        assertTrue(res.isEstimatesAreSuggestions());
        assertEquals("HIGH", res.getTasks().get(0).getPriority());
        assertEquals(3.5, res.getTasks().get(1).getEstimatedHours());
    }

    @Test
    void rejectsUnknownPhaseReference() {
        String json = """
                {
                  "planSummary": "Summary",
                  "phases": [{ "phaseId": "PHASE_1", "phaseName": "Setup", "description": "Init" }],
                  "tasks": [{
                    "taskId": "TASK_1",
                    "phaseId": "PHASE_99",
                    "title": "Task",
                    "description": "Desc",
                    "priority": "HIGH",
                    "estimatedHours": 2,
                    "dependencies": [],
                    "relatedRequirementIds": ["REQ_1"],
                    "acceptanceCriteria": ["Done"]
                  }],
                  "planningNotes": []
                }
                """;

        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(json, sampleApprovedRequirements()));
    }

    @Test
    void rejectsUnapprovedRequirementReference() {
        String json = """
                {
                  "planSummary": "Summary",
                  "phases": [{ "phaseId": "PHASE_1", "phaseName": "Setup", "description": "Init" }],
                  "tasks": [{
                    "taskId": "TASK_1",
                    "phaseId": "PHASE_1",
                    "title": "Task",
                    "description": "Desc",
                    "priority": "HIGH",
                    "estimatedHours": 2,
                    "dependencies": [],
                    "relatedRequirementIds": ["REQ_UNKNOWN"],
                    "acceptanceCriteria": ["Done"]
                  }],
                  "planningNotes": []
                }
                """;

        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(json, sampleApprovedRequirements()));
    }

    @Test
    void rejectsSelfDependency() {
        String json = """
                {
                  "planSummary": "Summary",
                  "phases": [{ "phaseId": "PHASE_1", "phaseName": "Setup", "description": "Init" }],
                  "tasks": [{
                    "taskId": "TASK_1",
                    "phaseId": "PHASE_1",
                    "title": "Task",
                    "description": "Desc",
                    "priority": "HIGH",
                    "estimatedHours": 2,
                    "dependencies": ["TASK_1"],
                    "relatedRequirementIds": ["REQ_1"],
                    "acceptanceCriteria": ["Done"]
                  }],
                  "planningNotes": []
                }
                """;

        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(json, sampleApprovedRequirements()));
    }

    @Test
    void rejectsCircularDependencies() {
        String json = """
                {
                  "planSummary": "Summary",
                  "phases": [{ "phaseId": "PHASE_1", "phaseName": "Setup", "description": "Init" }],
                  "tasks": [
                    {
                      "taskId": "TASK_1",
                      "phaseId": "PHASE_1",
                      "title": "Task 1",
                      "description": "Desc 1",
                      "priority": "HIGH",
                      "estimatedHours": 2,
                      "dependencies": ["TASK_2"],
                      "relatedRequirementIds": ["REQ_1"],
                      "acceptanceCriteria": ["Done 1"]
                    },
                    {
                      "taskId": "TASK_2",
                      "phaseId": "PHASE_1",
                      "title": "Task 2",
                      "description": "Desc 2",
                      "priority": "MEDIUM",
                      "estimatedHours": 3,
                      "dependencies": ["TASK_1"],
                      "relatedRequirementIds": ["REQ_2"],
                      "acceptanceCriteria": ["Done 2"]
                    }
                  ],
                  "planningNotes": []
                }
                """;

        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(json, sampleApprovedRequirements()));
    }

    @Test
    void rejectsInvalidHoursAndPriority() {
        String badHours = """
                {
                  "planSummary": "Summary",
                  "phases": [{ "phaseId": "PHASE_1", "phaseName": "Setup", "description": "Init" }],
                  "tasks": [{
                    "taskId": "TASK_1",
                    "phaseId": "PHASE_1",
                    "title": "Task",
                    "description": "Desc",
                    "priority": "HIGH",
                    "estimatedHours": 0,
                    "dependencies": [],
                    "relatedRequirementIds": ["REQ_1"],
                    "acceptanceCriteria": ["Done"]
                  }],
                  "planningNotes": []
                }
                """;
        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(badHours, sampleApprovedRequirements()));

        String badPriority = badHours.replace("\"estimatedHours\": 0", "\"estimatedHours\": 4").replace("\"HIGH\"", "\"URGENT\"");
        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(badPriority, sampleApprovedRequirements()));
    }
}
