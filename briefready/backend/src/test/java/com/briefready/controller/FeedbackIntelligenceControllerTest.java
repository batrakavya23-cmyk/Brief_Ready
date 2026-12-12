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
class FeedbackIntelligenceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void rejectsBlankFeedbackText() throws Exception {
        String body = """
                {
                  "projectId": "BR-2026-0004-W2N",
                  "projectTitle": "Onboarding Kit",
                  "serviceCategory": "Copy & Content Strategy",
                  "projectStatus": "Completed",
                  "rating": 5,
                  "feedbackText": "   ",
                  "clientPublicConsent": false
                }
                """;

        mockMvc.perform(post("/api/ai/feedback/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }

    @Test
    void rejectsOutOfRangeRating() throws Exception {
        String body = """
                {
                  "projectId": "BR-2026-0004-W2N",
                  "projectTitle": "Onboarding Kit",
                  "rating": 7,
                  "feedbackText": "Great work",
                  "clientPublicConsent": false
                }
                """;

        mockMvc.perform(post("/api/ai/feedback/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }

    @Test
    void returnsMissingApiKeyErrorWithCorsHeader() throws Exception {
        String body = """
                {
                  "projectId": "BR-2026-0004-W2N",
                  "projectTitle": "Onboarding Kit",
                  "serviceCategory": "Copy & Content Strategy",
                  "projectStatus": "Completed",
                  "rating": 5,
                  "feedbackText": "The copy package was clear and ready for our partners.",
                  "clientPublicConsent": true
                }
                """;

        mockMvc.perform(post("/api/ai/feedback/analyze")
                        .header("Origin", "http://127.0.0.1:8765")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isServiceUnavailable())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://127.0.0.1:8765"))
                .andExpect(jsonPath("$.error").value("GEMINI_NOT_CONFIGURED"));
    }
}
