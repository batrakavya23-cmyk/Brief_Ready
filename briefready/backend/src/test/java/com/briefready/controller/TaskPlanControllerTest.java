package com.briefready.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "briefready.gemini.api-key=",
        "briefready.gemini.model=gemini-4-hydrogen"
})
class TaskPlanControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private String baseRequest(String status, String snapDigest, String currDigest, String reqStatus) {
        return """
                {
                  "projectId": "BR-2026-0001-ABC",
                  "projectTitle": "Portfolio Website",
                  "serviceCategory": "Web Design & Development",
                  "scopeApprovalStatus": "%s",
                  "approvedScopeVersion": 1,
                  "approvedAt": "2026-12-11T19:00:00.000Z",
                  "approvedBy": "Independent Freelance Studio",
                  "approvedSnapshotDigest": "%s",
                  "currentScopeDigest": "%s",
                  "scopeModifiedSinceApproval": false,
                  "approvedRequirements": [
                    {
                      "requirementId": "REQ_1",
                      "title": "Named core pages",
                      "category": "DELIVERABLE",
                      "description": "Home, About, Projects and Contact pages.",
                      "status": "%s",
                      "evidenceQuote": "Home, About, Projects and Contact",
                      "explanation": "Explicitly named."
                    }
                  ],
                  "expectedDeadline": "",
                  "clarificationNotes": "",
                  "additionalContext": ""
                }
                """.formatted(status, snapDigest, currDigest, reqStatus);
    }

    @Test
    void rejectsUnapprovedScope() throws Exception {
        mockMvc.perform(post("/api/ai/task-plan/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(baseRequest("NEEDS_CLARIFICATION", "d1", "d1", "CONFIRMED")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("SCOPE_NOT_APPROVED"));
    }

    @Test
    void rejectsScopeModifiedAfterApproval() throws Exception {
        mockMvc.perform(post("/api/ai/task-plan/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(baseRequest("APPROVED", "digest-v1", "digest-edited", "CONFIRMED")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("SCOPE_MODIFIED_AFTER_APPROVAL"));
    }

    @Test
    void rejectsApprovedScopeWithoutConfirmedRequirements() throws Exception {
        mockMvc.perform(post("/api/ai/task-plan/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(baseRequest("APPROVED", "d1", "d1", "MISSING")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("NO_CONFIRMED_REQUIREMENTS"));
    }

    @Test
    void returnsMissingApiKeyErrorForValidApprovedScopeWithoutKey() throws Exception {
        mockMvc.perform(post("/api/ai/task-plan/generate")
                        .header("Origin", "http://127.0.0.1:8765")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(baseRequest("APPROVED", "d1", "d1", "CONFIRMED")))
                .andExpect(status().isServiceUnavailable())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://127.0.0.1:8765"))
                .andExpect(jsonPath("$.error").value("GEMINI_NOT_CONFIGURED"));
    }
}
