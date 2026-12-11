package com.briefready.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "briefready.gemini.api-key=",
        "briefready.gemini.model=gemini-4-hydrogen"
})
class RequirementAnalysisControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void healthEndpointRespondsWithoutCallingGemini() throws Exception {
        mockMvc.perform(get("/api/health")
                        .header("Origin", "http://127.0.0.1:8765"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://127.0.0.1:8765"))
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.geminiConfigured").value(false))
                .andExpect(jsonPath("$.model").value("gemini-4-hydrogen"))
                .andExpect(jsonPath("$.apiSurface").value("GenerateContent"));
    }

    @Test
    void blankOriginalRequestIsRejectedWith400() throws Exception {
        String body = """
                {
                  "projectTitle": "Portfolio Website",
                  "serviceCategory": "Web Design & Development",
                  "originalRequest": "   "
                }
                """;

        mockMvc.perform(post("/api/ai/requirements/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }

    @Test
    void overlengthOriginalRequestIsRejectedWith400() throws Exception {
        String huge = "a".repeat(10001);
        String body = """
                {
                  "projectTitle": "Huge Request",
                  "serviceCategory": "Other",
                  "originalRequest": "%s"
                }
                """.formatted(huge);

        mockMvc.perform(post("/api/ai/requirements/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }

    @Test
    void missingApiKeyReturnsClearConfigurationError() throws Exception {
        String body = """
                {
                  "projectTitle": "Portfolio Website",
                  "serviceCategory": "Web Design & Development",
                  "originalRequest": "I need a portfolio website with Home, About, Projects and Contact."
                }
                """;

        mockMvc.perform(post("/api/ai/requirements/analyze")
                        .header("Origin", "http://localhost:8765")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isServiceUnavailable())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:8765"))
                .andExpect(jsonPath("$.error").value("GEMINI_NOT_CONFIGURED"))
                .andExpect(jsonPath("$.message").exists());
    }
}
