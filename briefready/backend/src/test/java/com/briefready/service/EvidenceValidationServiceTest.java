package com.briefready.service;

import com.briefready.dto.RequirementAnalysisResponse;
import com.briefready.dto.RequirementItem;
import com.briefready.exception.InvalidModelOutputException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EvidenceValidationServiceTest {

    private static final String SAMPLE_REQUEST =
            "I need a portfolio website with around five pages, including Home, About, Projects and Contact. "
                    + "It should have a modern design and a project gallery. Please add a contact form. I need it ASAP.";

    private final EvidenceValidationService service = new EvidenceValidationService(new ObjectMapper());

    @Test
    void verifiesValidConfirmedUnclearAndMissingRequirements() {
        String json = """
                {
                  "projectSummary": "A portfolio website with named core pages, a project gallery, and a contact form.",
                  "requirements": [
                    {
                      "title": "Named core pages",
                      "category": "DELIVERABLE",
                      "description": "Include Home, About, Projects, and Contact pages.",
                      "status": "CONFIRMED",
                      "evidenceQuote": "Home, About, Projects and Contact",
                      "explanation": "Explicitly named in the client request."
                    },
                    {
                      "title": "Total page count",
                      "category": "DELIVERABLE",
                      "description": "Client mentioned approximately five pages.",
                      "status": "UNCLEAR",
                      "evidenceQuote": "around five pages",
                      "explanation": "Approximate count needs confirmation."
                    },
                    {
                      "title": "Modern aesthetic",
                      "category": "DESIGN",
                      "description": "Modern visual style requested.",
                      "status": "UNCLEAR",
                      "evidenceQuote": "modern design",
                      "explanation": "Subjective design requirement requiring visual references."
                    },
                    {
                      "title": "Exact delivery date",
                      "category": "DEADLINE",
                      "description": "Specific calendar deadline is absent.",
                      "status": "MISSING",
                      "evidenceQuote": "",
                      "explanation": "ASAP does not define a concrete date."
                    }
                  ],
                  "clarificationQuestions": [
                    {
                      "question": "What target launch date should we plan toward?",
                      "priority": "HIGH",
                      "relatedRequirementTitle": "Exact delivery date",
                      "reason": "The request only says ASAP without a specific deadline."
                    }
                  ],
                  "analysisNotes": "Page count, design direction, and exact launch date require clarification."
                }
                """;

        RequirementAnalysisResponse res = service.parseAndValidate(json, SAMPLE_REQUEST);
        assertEquals(4, res.getRequirements().size());

        RequirementItem confirmed = res.getRequirements().get(0);
        assertEquals("CONFIRMED", confirmed.getStatus());
        assertTrue(confirmed.isEvidenceVerified());
        assertEquals("Home, About, Projects and Contact", confirmed.getEvidenceQuote());

        RequirementItem unclear = res.getRequirements().get(1);
        assertEquals("UNCLEAR", unclear.getStatus());
        assertTrue(unclear.isEvidenceVerified());
        assertEquals("around five pages", unclear.getEvidenceQuote());

        RequirementItem missing = res.getRequirements().get(3);
        assertEquals("MISSING", missing.getStatus());
        assertTrue(missing.isEvidenceVerified());
        assertEquals("", missing.getEvidenceQuote());
    }

    @Test
    void downgradesConfirmedItemWhenEvidenceQuoteIsFabricated() {
        String json = """
                {
                  "projectSummary": "Portfolio website.",
                  "requirements": [
                    {
                      "title": "CMS Integration",
                      "category": "FEATURE",
                      "description": "Client wants WordPress.",
                      "status": "CONFIRMED",
                      "evidenceQuote": "Please build it on WordPress CMS",
                      "explanation": "Explicitly stated."
                    }
                  ],
                  "clarificationQuestions": [],
                  "analysisNotes": ""
                }
                """;

        RequirementAnalysisResponse res = service.parseAndValidate(json, SAMPLE_REQUEST);
        RequirementItem item = res.getRequirements().get(0);

        assertEquals("UNCLEAR", item.getStatus());
        assertFalse(item.isEvidenceVerified());
        assertEquals("", item.getEvidenceQuote());
        assertTrue(item.getExplanation().contains("Downgraded from CONFIRMED"));
    }

    @Test
    void clearsFabricatedQuoteOnMissingRequirement() {
        String json = """
                {
                  "projectSummary": "Portfolio website.",
                  "requirements": [
                    {
                      "title": "Budget",
                      "category": "BUDGET",
                      "description": "Budget was not specified.",
                      "status": "MISSING",
                      "evidenceQuote": "Budget is $2000",
                      "explanation": "Not stated."
                    }
                  ],
                  "clarificationQuestions": [],
                  "analysisNotes": ""
                }
                """;

        RequirementAnalysisResponse res = service.parseAndValidate(json, SAMPLE_REQUEST);
        RequirementItem item = res.getRequirements().get(0);

        assertEquals("MISSING", item.getStatus());
        assertFalse(item.isEvidenceVerified());
        assertEquals("", item.getEvidenceQuote());
    }

    @Test
    void rejectsUnsupportedCategoryOrStatus() {
        String badJson = """
                {
                  "projectSummary": "Portfolio website.",
                  "requirements": [
                    {
                      "title": "Gallery",
                      "category": "UNKNOWN_CAT",
                      "description": "Gallery feature.",
                      "status": "CONFIRMED",
                      "evidenceQuote": "project gallery",
                      "explanation": "Stated."
                    }
                  ],
                  "clarificationQuestions": [],
                  "analysisNotes": ""
                }
                """;

        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(badJson, SAMPLE_REQUEST));
    }
}
