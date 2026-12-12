package com.briefready.service;

import com.briefready.dto.FeedbackIntelligenceRequest;
import com.briefready.dto.FeedbackIntelligenceResponse;
import com.briefready.exception.InvalidModelOutputException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class FeedbackValidationServiceTest {

    private final FeedbackValidationService service = new FeedbackValidationService(new ObjectMapper());

    private FeedbackIntelligenceRequest baseRequest(boolean consent) {
        FeedbackIntelligenceRequest req = new FeedbackIntelligenceRequest();
        req.setProjectId("BR-2026-0004-W2N");
        req.setProjectTitle("Wholesale Trade Messaging & Onboarding Kit");
        req.setServiceCategory("Copy & Content Strategy");
        req.setProjectStatus("Completed");
        req.setRating(5);
        req.setFeedbackText("The onboarding guide saved our team hours every week, though kickoff alignment took an extra call.");
        req.setClientPublicConsent(consent);
        return req;
    }

    @Test
    void validatesThemesEvidenceQuotesAndConsentNotice() {
        String rawJson = """
                {
                  "feedbackSummary": "Strong time-saving value from the onboarding kit with minor kickoff friction.",
                  "themes": [
                    {
                      "theme": "Operational efficiency",
                      "sentiment": "POSITIVE",
                      "summary": "Onboarding guide reduced recurring team effort.",
                      "evidenceQuote": "saved our team hours every week"
                    },
                    {
                      "theme": "Kickoff pacing",
                      "sentiment": "MIXED",
                      "summary": "Initial alignment needed an extra call.",
                      "evidenceQuote": "fabricate-mismatch-quote"
                    }
                  ],
                  "improvementSuggestions": [
                    {
                      "title": "Pre-kickoff async questionnaire",
                      "action": "Collect kickoff goals in writing 24h before the first call.",
                      "priority": "MEDIUM",
                      "relatedTheme": "Kickoff pacing"
                    }
                  ],
                  "marketingDrafts": {
                    "linkedinPost": "Draft LinkedIn reflection on simplifying B2B onboarding copy.",
                    "socialCaption": "Clear onboarding turns partner launches into repeatable workflows.",
                    "portfolioDescription": "Structured partner onboarding kit for Hearthstone Roasters.",
                    "testimonialQuote": "The onboarding guide saved our team hours every week.",
                    "caseStudySummary": "Challenge: scattered onboarding. Solution: crisp kit. Outcome: hours saved weekly."
                  }
                }
                """;

        FeedbackIntelligenceResponse res = service.parseAndValidate(rawJson, baseRequest(false));
        assertFalse(res.isClientPublicConsent());
        assertTrue(res.getConsentNotice().contains("NOT granted"));
        assertTrue(res.getThemes().get(0).isEvidenceVerified());
        assertFalse(res.getThemes().get(1).isEvidenceVerified());
        assertEquals("MEDIUM", res.getImprovementSuggestions().get(0).getPriority());
    }

    @Test
    void rejectsIncompleteMarketingDrafts() {
        String badJson = """
                {
                  "feedbackSummary": "Summary",
                  "themes": [{ "theme": "Clarity", "sentiment": "POSITIVE", "summary": "Clear", "evidenceQuote": "hours" }],
                  "improvementSuggestions": [{ "title": "T", "action": "A", "priority": "LOW", "relatedTheme": "Clarity" }],
                  "marketingDrafts": {
                    "linkedinPost": "Post",
                    "socialCaption": "",
                    "portfolioDescription": "Portfolio",
                    "testimonialQuote": "Quote",
                    "caseStudySummary": "Case"
                  }
                }
                """;

        assertThrows(InvalidModelOutputException.class, () -> service.parseAndValidate(badJson, baseRequest(true)));
    }
}
