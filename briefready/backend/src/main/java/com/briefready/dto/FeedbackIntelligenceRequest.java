package com.briefready.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

public class FeedbackIntelligenceRequest {

    @NotBlank(message = "Project ID is required.")
    @Size(max = 100)
    private String projectId;

    @NotBlank(message = "Project title is required.")
    @Size(max = 300)
    private String projectTitle;

    @Size(max = 150)
    private String serviceCategory;

    @Size(max = 60)
    private String projectStatus;

    @NotNull(message = "Client rating is required.")
    @Min(value = 1, message = "Rating must be between 1 and 5.")
    @Max(value = 5, message = "Rating must be between 1 and 5.")
    private Integer rating;

    @NotBlank(message = "Written client feedback is required.")
    @Size(max = 8000, message = "Feedback cannot exceed 8,000 characters.")
    private String feedbackText;

    private boolean clientPublicConsent;

    @Size(max = 4000)
    private String approvedScopeSummary;

    @Valid
    private List<ApprovedRequirementDto> approvedRequirements = new ArrayList<>();

    public String getProjectId() {
        return projectId;
    }

    public void setProjectId(String projectId) {
        this.projectId = projectId;
    }

    public String getProjectTitle() {
        return projectTitle;
    }

    public void setProjectTitle(String projectTitle) {
        this.projectTitle = projectTitle;
    }

    public String getServiceCategory() {
        return serviceCategory;
    }

    public void setServiceCategory(String serviceCategory) {
        this.serviceCategory = serviceCategory;
    }

    public String getProjectStatus() {
        return projectStatus;
    }

    public void setProjectStatus(String projectStatus) {
        this.projectStatus = projectStatus;
    }

    public Integer getRating() {
        return rating;
    }

    public void setRating(Integer rating) {
        this.rating = rating;
    }

    public String getFeedbackText() {
        return feedbackText;
    }

    public void setFeedbackText(String feedbackText) {
        this.feedbackText = feedbackText;
    }

    public boolean isClientPublicConsent() {
        return clientPublicConsent;
    }

    public void setClientPublicConsent(boolean clientPublicConsent) {
        this.clientPublicConsent = clientPublicConsent;
    }

    public String getApprovedScopeSummary() {
        return approvedScopeSummary;
    }

    public void setApprovedScopeSummary(String approvedScopeSummary) {
        this.approvedScopeSummary = approvedScopeSummary;
    }

    public List<ApprovedRequirementDto> getApprovedRequirements() {
        return approvedRequirements;
    }

    public void setApprovedRequirements(List<ApprovedRequirementDto> approvedRequirements) {
        this.approvedRequirements = approvedRequirements != null ? approvedRequirements : new ArrayList<>();
    }
}
