package com.briefready.service;

import com.briefready.config.GeminiConfig;
import com.briefready.dto.RequirementAnalysisRequest;
import com.briefready.dto.RequirementAnalysisResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.genai.types.Schema;
import com.google.genai.types.Type;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Staged live diagnostic tests against Google Gemini API (Stages 1-4).
 * Runs automatically when GEMINI_API_KEY is set in the environment.
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
@EnabledIfEnvironmentVariable(named = "GEMINI_API_KEY", matches = ".+")
class GeminiLiveDiagnosticTest {

    private static final String SAMPLE_REQUEST =
            "I need a portfolio website with around five pages, including Home, About, Projects and Contact. "
                    + "It should have a modern design and a project gallery. Please add a contact form. I need it ASAP.";

    private final ObjectMapper mapper = new ObjectMapper();

    private GeminiConfig liveConfig() {
        String key = System.getenv("GEMINI_API_KEY");
        String model = System.getenv("GEMINI_MODEL");
        return new GeminiConfig(key, model, "auto", "");
    }

    @Test
    @Order(1)
    void stage1MinimalPlainTextRequest() {
        GeminiInteractionClient client = new GeminiInteractionClient(liveConfig());
        String text = client.generatePlainText("Reply with exactly the single word READY.");
        assertNotNull(text);
        assertFalse(text.isBlank());
    }

    @Test
    @Order(2)
    void stage2SimpleStructuredJsonRequest() throws Exception {
        GeminiInteractionClient client = new GeminiInteractionClient(liveConfig());
        Schema simpleSchema = Schema.builder()
                .type(Type.Known.OBJECT)
                .properties(Map.of(
                        "status", Schema.builder().type(Type.Known.STRING).build(),
                        "count", Schema.builder().type(Type.Known.INTEGER).build()
                ))
                .required(List.of("status", "count"))
                .build();

        String raw = client.generateStructuredJson(
                "Return valid JSON only.",
                "Return status='OK' and count=2.",
                simpleSchema,
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "status", Map.of("type", "string"),
                                "count", Map.of("type", "integer")
                        ),
                        "required", List.of("status", "count")
                )
        );

        JsonNode node = mapper.readTree(raw);
        assertTrue(node.hasNonNull("status"));
        assertTrue(node.hasNonNull("count"));
    }

    @Test
    @Order(3)
    void stage3And4CompleteRequirementAnalysisAndEvidenceValidation() {
        GeminiConfig config = liveConfig();
        GeminiInteractionClient client = new GeminiInteractionClient(config);
        EvidenceValidationService validationService = new EvidenceValidationService(mapper);
        GeminiRequirementService reqService = new GeminiRequirementService(client, validationService);

        RequirementAnalysisRequest req = new RequirementAnalysisRequest();
        req.setProjectTitle("Portfolio Website");
        req.setServiceCategory("Web Design & Development");
        req.setOriginalRequest(SAMPLE_REQUEST);

        RequirementAnalysisResponse res = reqService.analyze(req);
        assertNotNull(res.getProjectSummary());
        assertFalse(res.getRequirements().isEmpty());
        assertFalse(res.getClarificationQuestions().isEmpty());
        assertTrue(res.getRequirements().stream().anyMatch(r -> "CONFIRMED".equals(r.getStatus())));
        assertTrue(res.getRequirements().stream().anyMatch(r -> "UNCLEAR".equals(r.getStatus())));
        assertTrue(res.getRequirements().stream().anyMatch(r -> "MISSING".equals(r.getStatus())));
    }
}
