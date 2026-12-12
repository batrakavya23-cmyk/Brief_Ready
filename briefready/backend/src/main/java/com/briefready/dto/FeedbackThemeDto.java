package com.briefready.dto;

public class FeedbackThemeDto {

    private String theme;
    private String sentiment;
    private String summary;
    private String evidenceQuote;
    private boolean evidenceVerified;

    public String getTheme() {
        return theme;
    }

    public void setTheme(String theme) {
        this.theme = theme;
    }

    public String getSentiment() {
        return sentiment;
    }

    public void setSentiment(String sentiment) {
        this.sentiment = sentiment;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public String getEvidenceQuote() {
        return evidenceQuote;
    }

    public void setEvidenceQuote(String evidenceQuote) {
        this.evidenceQuote = evidenceQuote;
    }

    public boolean isEvidenceVerified() {
        return evidenceVerified;
    }

    public void setEvidenceVerified(boolean evidenceVerified) {
        this.evidenceVerified = evidenceVerified;
    }
}
