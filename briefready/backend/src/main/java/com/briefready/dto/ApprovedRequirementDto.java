package com.briefready.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ApprovedRequirementDto {

    @NotBlank(message = "Requirement ID is required.")
    @Size(max = 64)
    private String requirementId;

    @NotBlank(message = "Requirement title is required.")
    @Size(max = 300)
    private String title;

    @NotBlank(message = "Requirement category is required.")
    @Size(max = 64)
    private String category;

    @NotBlank(message = "Requirement description is required.")
    @Size(max = 3000)
    private String description;

    @NotBlank(message = "Requirement status is required.")
    @Size(max = 32)
    private String status;

    @Size(max = 2000)
    private String evidenceQuote;

    @Size(max = 2000)
    private String explanation;

    @Size(max = 2000)
    private String clarificationAnswer;

    public String getRequirementId() {
        return requirementId;
    }

    public void setRequirementId(String requirementId) {
        this.requirementId = requirementId;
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

    public String getClarificationAnswer() {
        return clarificationAnswer;
    }

    public void setClarificationAnswer(String clarificationAnswer) {
        this.clarificationAnswer = clarificationAnswer;
    }
}
