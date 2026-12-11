package com.briefready.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class RequirementAnalysisRequest {

    @Size(max = 300, message = "Project title must not exceed 300 characters.")
    private String projectTitle;

    @Size(max = 150, message = "Service category must not exceed 150 characters.")
    private String serviceCategory;

    @NotBlank(message = "Original project request is required.")
    @Size(max = 10000, message = "Original project request must not exceed 10,000 characters.")
    private String originalRequest;

    @Size(max = 100, message = "Expected deadline must not exceed 100 characters.")
    private String expectedDeadline;

    @Size(max = 5000, message = "Additional context must not exceed 5,000 characters.")
    private String additionalContext;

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

    public String getOriginalRequest() {
        return originalRequest;
    }

    public void setOriginalRequest(String originalRequest) {
        this.originalRequest = originalRequest;
    }

    public String getExpectedDeadline() {
        return expectedDeadline;
    }

    public void setExpectedDeadline(String expectedDeadline) {
        this.expectedDeadline = expectedDeadline;
    }

    public String getAdditionalContext() {
        return additionalContext;
    }

    public void setAdditionalContext(String additionalContext) {
        this.additionalContext = additionalContext;
    }
}
