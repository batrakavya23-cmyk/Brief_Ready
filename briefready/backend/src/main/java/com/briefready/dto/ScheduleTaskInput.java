package com.briefready.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

public class ScheduleTaskInput {

    @NotBlank(message = "Task ID is required.")
    @Size(max = 100)
    private String taskId;

    @Size(max = 100)
    private String phaseId;

    @NotBlank(message = "Task title is required.")
    @Size(max = 300)
    private String title;

    @Size(max = 32)
    private String priority;

    @NotNull(message = "Task estimated hours is required.")
    @DecimalMin(value = "0.25", message = "Task estimated hours must be at least 0.25.")
    @DecimalMax(value = "500.0", message = "Task estimated hours cannot exceed 500.")
    private Double estimatedHours;

    @Size(max = 40)
    private String status;

    private List<String> dependencies = new ArrayList<>();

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

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public List<String> getDependencies() {
        return dependencies;
    }

    public void setDependencies(List<String> dependencies) {
        this.dependencies = dependencies != null ? dependencies : new ArrayList<>();
    }
}
