package com.briefready.service;

import com.briefready.dto.FeedbackIntelligenceRequest;
import com.briefready.dto.FeedbackIntelligenceResponse;
import com.briefready.dto.FeedbackThemeDto;
import com.briefready.dto.ImprovementSuggestionDto;
import com.briefready.dto.MarketingDraftsDto;
import com.briefready.exception.InvalidModelOutputException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class FeedbackValidationService {

    public static final Set<String> ALLOWED_SENTIMENTS = Set.of("POSITIVE", "NEGATIVE", "MIXED");

    private final ObjectMapper objectMapper;

    public FeedbackValidationService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public FeedbackIntelligenceResponse parseAndValidate(String rawJson, FeedbackIntelligenceRequest request) {
        if (rawJson == null || rawJson.isBlank()) {
            throw new InvalidModelOutputException("Gemini returned an empty feedback intelligence response.");
        }

        FeedbackIntelligenceResponse parsed;
        try {
            parsed = objectMapper.readValue(rawJson, FeedbackIntelligenceResponse.class);
        } catch (JsonProcessingException ex) {
            throw new InvalidModelOutputException("Gemini output could not be parsed as valid feedback intelligence JSON.");
        }

        return validate(parsed, request);
    }

    private FeedbackIntelligenceResponse validate(FeedbackIntelligenceResponse res, FeedbackIntelligenceRequest req) {
        if (res.getFeedbackSummary() == null || res.getFeedbackSummary().isBlank()) {
            throw new InvalidModelOutputException("Gemini feedback summary was missing.");
        }
        if (res.getThemes() == null || res.getThemes().isEmpty()) {
            throw new InvalidModelOutputException("Gemini did not extract any feedback themes.");
        }
        if (res.getImprovementSuggestions() == null || res.getImprovementSuggestions().isEmpty()) {
            throw new InvalidModelOutputException("Gemini did not return improvement suggestions.");
        }
        if (res.getMarketingDrafts() == null) {
            throw new InvalidModelOutputException("Gemini did not return marketing drafts.");
        }

        String sourceFeedback = req.getFeedbackText() != null ? req.getFeedbackText() : "";
        List<FeedbackThemeDto> validThemes = new ArrayList<>();
        for (FeedbackThemeDto t : res.getThemes()) {
            if (t == null || isBlank(t.getTheme()) || isBlank(t.getSummary())) {
                throw new InvalidModelOutputException("Gemini returned an incomplete feedback theme.");
            }
            String sentiment = normalizeSentiment(t.getSentiment());
            t.setSentiment(sentiment);
            t.setTheme(t.getTheme().trim());
            t.setSummary(t.getSummary().trim());

            String quote = t.getEvidenceQuote() != null ? t.getEvidenceQuote().trim() : "";
            boolean verified = !quote.isEmpty() && sourceFeedback.contains(quote);
            t.setEvidenceQuote(quote);
            t.setEvidenceVerified(verified);
            validThemes.add(t);
        }

        List<ImprovementSuggestionDto> validSuggestions = new ArrayList<>();
        for (ImprovementSuggestionDto s : res.getImprovementSuggestions()) {
            if (s == null || isBlank(s.getTitle()) || isBlank(s.getAction())) {
                throw new InvalidModelOutputException("Gemini returned an incomplete improvement suggestion.");
            }
            String priority = normalizePriority(s.getPriority());
            s.setTitle(s.getTitle().trim());
            s.setAction(s.getAction().trim());
            s.setPriority(priority);
            s.setRelatedTheme(s.getRelatedTheme() != null ? s.getRelatedTheme().trim() : "");
            validSuggestions.add(s);
        }

        MarketingDraftsDto drafts = validateDrafts(res.getMarketingDrafts());

        res.setProjectId(req.getProjectId());
        res.setRating(req.getRating());
        res.setClientPublicConsent(req.isClientPublicConsent());
        res.setFeedbackSummary(res.getFeedbackSummary().trim());
        res.setThemes(validThemes);
        res.setImprovementSuggestions(validSuggestions);
        res.setMarketingDrafts(drafts);
        res.setConsentNotice(req.isClientPublicConsent()
                ? "Client public consent recorded. Freelancer review still required before publishing."
                : "Client public consent NOT granted. Testimonial draft must stay internal until explicit client permission is recorded.");
        return res;
    }

    private MarketingDraftsDto validateDrafts(MarketingDraftsDto drafts) {
        if (isBlank(drafts.getLinkedinPost())
                || isBlank(drafts.getSocialCaption())
                || isBlank(drafts.getPortfolioDescription())
                || isBlank(drafts.getTestimonialQuote())
                || isBlank(drafts.getCaseStudySummary())) {
            throw new InvalidModelOutputException("Gemini marketing drafts were incomplete.");
        }
        drafts.setLinkedinPost(drafts.getLinkedinPost().trim());
        drafts.setSocialCaption(drafts.getSocialCaption().trim());
        drafts.setPortfolioDescription(drafts.getPortfolioDescription().trim());
        drafts.setTestimonialQuote(drafts.getTestimonialQuote().trim());
        drafts.setCaseStudySummary(drafts.getCaseStudySummary().trim());
        return drafts;
    }

    private String normalizeSentiment(String raw) {
        String up = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_SENTIMENTS.contains(up)) {
            throw new InvalidModelOutputException("Invalid theme sentiment: " + raw);
        }
        return up;
    }

    private String normalizePriority(String raw) {
        String up = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (!EvidenceValidationService.ALLOWED_PRIORITIES.contains(up)) {
            throw new InvalidModelOutputException("Invalid improvement suggestion priority: " + raw);
        }
        return up;
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
