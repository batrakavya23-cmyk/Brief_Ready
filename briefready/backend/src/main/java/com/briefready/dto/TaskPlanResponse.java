package com.briefready.dto;

import java.util.ArrayList;
import java.util.List;

public class TaskPlanResponse {

    private String planSummary;
    private List<TaskPhaseDto> phases = new ArrayList<>();
    private List<TaskItemDto> tasks = new ArrayList<>();
    private List<String> planningNotes = new ArrayList<>();
    private String projectId;
    private Integer scopeVersion;
    private String model;
    private String generatedAt;
    private boolean estimatesAreSuggestions = true;

    public String getPlanSummary() {
        return planSummary;
    }

    public void setPlanSummary(String planSummary) {
        this.planSummary = planSummary;
    }

    public List<TaskPhaseDto> getPhases() {
        return phases;
    }

    public void setPhases(List<TaskPhaseDto> phases) {
        this.phases = phases;
    }

    public List<TaskItemDto> getTasks() {
        return tasks;
    }

    public void setTasks(List<TaskItemDto> tasks) {
        this.tasks = tasks;
    }

    public List<String> getPlanningNotes() {
        return planningNotes;
    }

    public void setPlanningNotes(List<String> planningNotes) {
        this.planningNotes = planningNotes;
    }

    public String getProjectId() {
        return projectId;
    }

    public void setProjectId(String projectId) {
        this.projectId = projectId;
    }

    public Integer getScopeVersion() {
        return scopeVersion;
    }

    public void setScopeVersion(Integer scopeVersion) {
        this.scopeVersion = scopeVersion;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getGeneratedAt() {
        return generatedAt;
    }

    public void setGeneratedAt(String generatedAt) {
        this.generatedAt = generatedAt;
    }

    public boolean isEstimatesAreSuggestions() {
        return estimatesAreSuggestions;
    }

    public void setEstimatesAreSuggestions(boolean estimatesAreSuggestions) {
        this.estimatesAreSuggestions = estimatesAreSuggestions;
    }
}
