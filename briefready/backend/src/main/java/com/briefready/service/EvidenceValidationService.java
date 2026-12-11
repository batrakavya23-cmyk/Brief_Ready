package com.briefready.service;

import com.briefready.dto.ClarificationQuestion;
import com.briefready.dto.RequirementAnalysisResponse;
import com.briefready.dto.RequirementItem;
import com.briefready.exception.InvalidModelOutputException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class EvidenceValidationService {

    public static final Set<String> ALLOWED_CATEGORIES = Set.of(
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
    );

    public static final Set<String> ALLOWED_STATUSES = Set.of(
            "CONFIRMED",
            "UNCLEAR",
            "MISSING"
    );

    public static final Set<String> ALLOWED_PRIORITIES = Set.of(
            "HIGH",
            "MEDIUM",
            "LOW"
    );

    private final ObjectMapper objectMapper;

    public EvidenceValidationService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public RequirementAnalysisResponse parseAndValidate(String rawJson, String originalRequest) {
        if (rawJson == null || rawJson.isBlank()) {
            throw new InvalidModelOutputException("Gemini returned an empty response.");
        }
        if (originalRequest == null || originalRequest.isBlank()) {
            throw new IllegalArgumentException("Original request must not be blank.");
        }

        RequirementAnalysisResponse parsed;
        try {
            parsed = objectMapper.readValue(rawJson, RequirementAnalysisResponse.class);
        } catch (JsonProcessingException ex) {
            throw new InvalidModelOutputException("Gemini output could not be parsed as the expected analysis JSON.");
        }

        return validateAndVerify(parsed, originalRequest);
    }

    public RequirementAnalysisResponse validateAndVerify(RequirementAnalysisResponse parsed, String originalRequest) {
        if (parsed == null) {
            throw new InvalidModelOutputException("Gemini returned an empty analysis payload.");
        }
        if (isBlank(parsed.getProjectSummary())) {
            throw new InvalidModelOutputException("Gemini output is missing projectSummary.");
        }
        if (parsed.getRequirements() == null || parsed.getRequirements().isEmpty()) {
            throw new InvalidModelOutputException("Gemini output did not include any requirement items.");
        }
        if (parsed.getClarificationQuestions() == null) {
            throw new InvalidModelOutputException("Gemini output is missing clarificationQuestions.");
        }
        if (parsed.getAnalysisNotes() == null) {
            parsed.setAnalysisNotes("");
        }

        List<RequirementItem> validatedItems = new ArrayList<>(parsed.getRequirements().size());
        for (int i = 0; i < parsed.getRequirements().size(); i++) {
            RequirementItem item = parsed.getRequirements().get(i);
            if (item == null) {
                throw new InvalidModelOutputException("Requirement item at index " + i + " is null.");
            }
            if (isBlank(item.getTitle()) || isBlank(item.getDescription()) || isBlank(item.getExplanation())) {
                throw new InvalidModelOutputException("Requirement item '" + safeStr(item.getTitle()) + "' is missing required text fields.");
            }

            String category = normalizeEnum(item.getCategory(), ALLOWED_CATEGORIES, "category");
            String status = normalizeEnum(item.getStatus(), ALLOWED_STATUSES, "status");
            String quote = item.getEvidenceQuote() == null ? "" : item.getEvidenceQuote();
            String explanation = item.getExplanation().trim();
            boolean evidenceVerified;

            if ("MISSING".equals(status)) {
                if (quote.isEmpty()) {
                    evidenceVerified = true;
                } else {
                    // Never display an invented quote for a MISSING requirement
                    quote = "";
                    evidenceVerified = false;
                }
            } else {
                boolean exactMatch = !quote.isEmpty() && originalRequest.contains(quote);
                if ("CONFIRMED".equals(status)) {
                    if (exactMatch) {
                        evidenceVerified = true;
                    } else {
                        // Downgrade CONFIRMED with invalid quote to UNCLEAR and flag unverified
                        status = "UNCLEAR";
                        quote = "";
                        evidenceVerified = false;
                        explanation = explanation
                                + " (Downgraded from CONFIRMED: quoted evidence did not match the original request verbatim.)";
                    }
                } else {
                    // UNCLEAR
                    if (exactMatch) {
                        evidenceVerified = true;
                    } else {
                        quote = "";
                        evidenceVerified = false;
                    }
                }
            }

            validatedItems.add(new RequirementItem(
                    item.getTitle().trim(),
                    category,
                    item.getDescription().trim(),
                    status,
                    quote,
                    explanation,
                    evidenceVerified
            ));
        }

        List<ClarificationQuestion> validatedQuestions = new ArrayList<>(parsed.getClarificationQuestions().size());
        for (int i = 0; i < parsed.getClarificationQuestions().size(); i++) {
            ClarificationQuestion q = parsed.getClarificationQuestions().get(i);
            if (q == null) {
                throw new InvalidModelOutputException("Clarification question at index " + i + " is null.");
            }
            if (isBlank(q.getQuestion()) || isBlank(q.getRelatedRequirementTitle()) || isBlank(q.getReason())) {
                throw new InvalidModelOutputException("Clarification question at index " + i + " is missing required fields.");
            }
            String priority = normalizeEnum(q.getPriority(), ALLOWED_PRIORITIES, "priority");
            validatedQuestions.add(new ClarificationQuestion(
                    q.getQuestion().trim(),
                    priority,
                    q.getRelatedRequirementTitle().trim(),
                    q.getReason().trim()
            ));
        }

        RequirementAnalysisResponse result = new RequirementAnalysisResponse();
        result.setProjectSummary(parsed.getProjectSummary().trim());
        result.setRequirements(validatedItems);
        result.setClarificationQuestions(validatedQuestions);
        result.setAnalysisNotes(parsed.getAnalysisNotes().trim());
        result.setModel(parsed.getModel());
        result.setAnalyzedAt(parsed.getAnalyzedAt());
        return result;
    }

    private String normalizeEnum(String raw, Set<String> allowed, String fieldName) {
        if (isBlank(raw)) {
            throw new InvalidModelOutputException("Gemini output is missing " + fieldName + ".");
        }
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        if (!allowed.contains(normalized)) {
            throw new InvalidModelOutputException("Gemini output returned unsupported " + fieldName + ": " + normalized);
        }
        return normalized;
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String safeStr(String s) {
        return s == null ? "(unnamed)" : s;
    }
}
