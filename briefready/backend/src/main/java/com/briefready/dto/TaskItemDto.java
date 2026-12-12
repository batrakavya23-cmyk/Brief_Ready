package com.briefready.dto;

import java.util.ArrayList;
import java.util.List;

public class TaskItemDto {

    private String taskId;
    private String phaseId;
    private String title;
    private String description;
    private String priority;
    private Double estimatedHours;
    private List<String> dependencies = new ArrayList<>();
    private List<String> relatedRequirementIds = new ArrayList<>();
    private List<String> acceptanceCriteria = new ArrayList<>();
    private List<SubtaskDto> subtasks = new ArrayList<>();

    public String getTaskId() {
        return taskId;
    }

    public void setTaskId(String taskId) {
        this.taskId = taskId;
    }

    public String getPhaseId() {
        return phaseId;
    }

    public void setPhaseId(String phaseId) {
        this.phaseId = phaseId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public Double getEstimatedHours() {
        return estimatedHours;
    }

    public void setEstimatedHours(Double estimatedHours) {
        this.estimatedHours = estimatedHours;
    }

    public List<String> getDependencies() {
        return dependencies;
    }

    public void setDependencies(List<String> dependencies) {
        this.dependencies = dependencies;
    }

    public List<String> getRelatedRequirementIds() {
        return relatedRequirementIds;
    }

    public void setRelatedRequirementIds(List<String> relatedRequirementIds) {
        this.relatedRequirementIds = relatedRequirementIds;
    }

    public List<String> getAcceptanceCriteria() {
        return acceptanceCriteria;
    }

    public void setAcceptanceCriteria(List<String> acceptanceCriteria) {
        this.acceptanceCriteria = acceptanceCriteria;
    }

    public List<SubtaskDto> getSubtasks() {
        return subtasks;
    }

    public void setSubtasks(List<SubtaskDto> subtasks) {
        this.subtasks = subtasks;
    }
}
