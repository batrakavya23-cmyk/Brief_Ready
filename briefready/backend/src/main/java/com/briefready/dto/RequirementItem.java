package com.briefready.dto;

public class RequirementItem {

    private String title;
    private String category;
    private String description;
    private String status;
    private String evidenceQuote;
    private String explanation;
    private boolean evidenceVerified;

    public RequirementItem() {
    }

    public RequirementItem(String title, String category, String description, String status,
                           String evidenceQuote, String explanation, boolean evidenceVerified) {
        this.title = title;
        this.category = category;
        this.description = description;
        this.status = status;
        this.evidenceQuote = evidenceQuote;
        this.explanation = explanation;
        this.evidenceVerified = evidenceVerified;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getEvidenceQuote() {
        return evidenceQuote;
    }

    public void setEvidenceQuote(String evidenceQuote) {
        this.evidenceQuote = evidenceQuote;
    }

    public String getExplanation() {
        return explanation;
    }

    public void setExplanation(String explanation) {
        this.explanation = explanation;
    }

    public boolean isEvidenceVerified() {
        return evidenceVerified;
    }

    public void setEvidenceVerified(boolean evidenceVerified) {
        this.evidenceVerified = evidenceVerified;
    }
}
