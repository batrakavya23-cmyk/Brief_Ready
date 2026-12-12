package com.briefready.dto;

import java.util.ArrayList;
import java.util.List;

public class FeedbackIntelligenceResponse {

    private String projectId;
    private int rating;
    private boolean clientPublicConsent;
    private String feedbackSummary;
    private List<FeedbackThemeDto> themes = new ArrayList<>();
    private List<ImprovementSuggestionDto> improvementSuggestions = new ArrayList<>();
    private MarketingDraftsDto marketingDrafts;
    private String consentNotice;
    private String model;
    private String analyzedAt;

    public String getProjectId() {
        return projectId;
    }

    public void setProjectId(String projectId) {
        this.projectId = projectId;
    }

    public int getRating() {
        return rating;
    }

    public void setRating(int rating) {
        this.rating = rating;
    }

    public boolean isClientPublicConsent() {
        return clientPublicConsent;
    }

    public void setClientPublicConsent(boolean clientPublicConsent) {
        this.clientPublicConsent = clientPublicConsent;
    }

    public String getFeedbackSummary() {
        return feedbackSummary;
    }

    public void setFeedbackSummary(String feedbackSummary) {
        this.feedbackSummary = feedbackSummary;
    }

    public List<FeedbackThemeDto> getThemes() {
        return themes;
    }

    public void setThemes(List<FeedbackThemeDto> themes) {
        this.themes = themes != null ? themes : new ArrayList<>();
    }

    public List<ImprovementSuggestionDto> getImprovementSuggestions() {
        return improvementSuggestions;
    }

    public void setImprovementSuggestions(List<ImprovementSuggestionDto> improvementSuggestions) {
        this.improvementSuggestions = improvementSuggestions != null ? improvementSuggestions : new ArrayList<>();
    }

    public MarketingDraftsDto getMarketingDrafts() {
        return marketingDrafts;
    }

    public void setMarketingDrafts(MarketingDraftsDto marketingDrafts) {
        this.marketingDrafts = marketingDrafts;
    }

    public String getConsentNotice() {
        return consentNotice;
    }

    public void setConsentNotice(String consentNotice) {
        this.consentNotice = consentNotice;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getAnalyzedAt() {
        return analyzedAt;
    }

    public void setAnalyzedAt(String analyzedAt) {
        this.analyzedAt = analyzedAt;
    }
}
