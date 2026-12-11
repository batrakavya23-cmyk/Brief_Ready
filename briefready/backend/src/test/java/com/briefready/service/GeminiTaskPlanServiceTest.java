package com.briefready.service;

import com.briefready.config.GeminiConfig;
import com.briefready.dto.ApprovedRequirementDto;
import com.briefready.dto.TaskPlanRequest;
import com.briefready.dto.TaskPlanResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.genai.types.Schema;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GeminiTaskPlanServiceTest {

    @Test
    void generatesAndStampsValidatedTaskPlanFromApprovedScope() {
        String validPlanJson = """
                {
                  "planSummary": "Structured portfolio execution plan.",
                  "phases": [
                    { "phaseId": "PHASE_1", "phaseName": "Architecture & Layout", "description": "Structure and wireframes." }
                  ],
                  "tasks": [
                    {
                      "taskId": "TASK_1",
                      "phaseId": "PHASE_1",
                      "title": "Build core pages",
                      "description": "Implement Home, About, Projects, and Contact views.",
                      "priority": "HIGH",
                      "estimatedHours": 6,
                      "dependencies": [],
                      "relatedRequirementIds": ["REQ_1"],
                      "acceptanceCriteria": ["All four named pages render and link cleanly."]
                    }
                  ],
                  "planningNotes": ["Exact target deadline remains unspecified."]
                }
                """;

        GeminiInteractionClient stubClient = new GeminiInteractionClient(
                new GeminiConfig("test-stub", "gemini-4-hydrogen", "auto", "")
        ) {
            @Override
            public String generateStructuredJson(String systemInstruction,
                                                 String userPrompt,
                                                 Schema responseSchema,
                                                 Map<String, Object> fallbackSchemaMap) {
                assertNotNull(responseSchema);
                assertTrue(userPrompt.contains("REQ_1"));
                assertTrue(userPrompt.contains("Named core pages"));
                return validPlanJson;
            }
        };

        GeminiTaskPlanService service = new GeminiTaskPlanService(
                stubClient,
                new TaskPlanValidationService(new ObjectMapper())
        );

        ApprovedRequirementDto req1 = new ApprovedRequirementDto();
        req1.setRequirementId("REQ_1");
        req1.setTitle("Named core pages");
        req1.setCategory("DELIVERABLE");
        req1.setDescription("Home, About, Projects and Contact pages.");
        req1.setStatus("CONFIRMED");

        TaskPlanRequest request = new TaskPlanRequest();
        request.setProjectId("BR-2026-0001-ABC");
        request.setProjectTitle("Portfolio Website");
        request.setServiceCategory("Web Design & Development");
        request.setScopeApprovalStatus("APPROVED");
        request.setApprovedScopeVersion(2);
        request.setApprovedAt("2026-12-11T19:00:00.000Z");
        request.setApprovedBy("Independent Freelance Studio");
        request.setApprovedSnapshotDigest("d1");
        request.setCurrentScopeDigest("d1");
        request.setScopeModifiedSinceApproval(false);
        request.setApprovedRequirements(List.of(req1));

        TaskPlanResponse response = service.generateTaskPlan(request);

        assertEquals("BR-2026-0001-ABC", response.getProjectId());
        assertEquals(2, response.getScopeVersion());
        assertEquals("gemini-4-hydrogen", response.getModel());
        assertNotNull(response.getGeneratedAt());
        assertTrue(response.isEstimatesAreSuggestions());
        assertEquals(1, response.getTasks().size());
        assertEquals("TASK_1", response.getTasks().get(0).getTaskId());
    }
}
