package com.briefready.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public class TaskPlanRequest {

    @NotBlank(message = "Project ID is required.")
    @Size(max = 100)
    private String projectId;

    @NotBlank(message = "Project title is required.")
    @Size(max = 300)
    private String projectTitle;

    @Size(max = 150)
    private String serviceCategory;

    @NotBlank(message = "Scope approval status is required.")
    private String scopeApprovalStatus;

    @NotNull(message = "Approved scope version is required.")
    @Min(value = 1, message = "Approved scope version must be at least 1.")
    private Integer approvedScopeVersion;

    @NotBlank(message = "Approval timestamp is required.")
    private String approvedAt;

    @NotBlank(message = "Approver name is required.")
    @Size(max = 200)
    private String approvedBy;

    private String approvedSnapshotDigest;
    private String currentScopeDigest;
    private Boolean scopeModifiedSinceApproval;

    @NotEmpty(message = "Approved requirements list cannot be empty.")
    @Valid
    private List<ApprovedRequirementDto> approvedRequirements;

    @Size(max = 100)
    private String expectedDeadline;

    @Size(max = 4000)
    private String clarificationNotes;

    @Size(max = 4000)
    private String additionalContext;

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

    public String getScopeApprovalStatus() {
        return scopeApprovalStatus;
    }

    public void setScopeApprovalStatus(String scopeApprovalStatus) {
        this.scopeApprovalStatus = scopeApprovalStatus;
    }

    public Integer getApprovedScopeVersion() {
        return approvedScopeVersion;
    }

    public void setApprovedScopeVersion(Integer approvedScopeVersion) {
        this.approvedScopeVersion = approvedScopeVersion;
    }

    public String getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(String approvedAt) {
        this.approvedAt = approvedAt;
    }

    public String getApprovedBy() {
        return approvedBy;
    }

    public void setApprovedBy(String approvedBy) {
        this.approvedBy = approvedBy;
    }

    public String getApprovedSnapshotDigest() {
        return approvedSnapshotDigest;
    }

    public void setApprovedSnapshotDigest(String approvedSnapshotDigest) {
        this.approvedSnapshotDigest = approvedSnapshotDigest;
    }

    public String getCurrentScopeDigest() {
        return currentScopeDigest;
    }

    public void setCurrentScopeDigest(String currentScopeDigest) {
        this.currentScopeDigest = currentScopeDigest;
    }

    public Boolean getScopeModifiedSinceApproval() {
        return scopeModifiedSinceApproval;
    }

    public void setScopeModifiedSinceApproval(Boolean scopeModifiedSinceApproval) {
        this.scopeModifiedSinceApproval = scopeModifiedSinceApproval;
    }

    public List<ApprovedRequirementDto> getApprovedRequirements() {
        return approvedRequirements;
    }

    public void setApprovedRequirements(List<ApprovedRequirementDto> approvedRequirements) {
        this.approvedRequirements = approvedRequirements;
    }

    public String getExpectedDeadline() {
        return expectedDeadline;
    }

    public void setExpectedDeadline(String expectedDeadline) {
        this.expectedDeadline = expectedDeadline;
    }

    public String getClarificationNotes() {
        return clarificationNotes;
    }

    public void setClarificationNotes(String clarificationNotes) {
        this.clarificationNotes = clarificationNotes;
    }

    public String getAdditionalContext() {
        return additionalContext;
    }

    public void setAdditionalContext(String additionalContext) {
        this.additionalContext = additionalContext;
    }
}
