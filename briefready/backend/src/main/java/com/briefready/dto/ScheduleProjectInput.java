package com.briefready.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

public class ScheduleProjectInput {

    @NotBlank(message = "Project ID is required.")
    @Size(max = 100)
    private String projectId;

    @NotBlank(message = "Project title is required.")
    @Size(max = 300)
    private String projectTitle;

    @Size(max = 60)
    private String projectStatus;

    @Size(max = 64)
    private String expectedDeadline;

    @Valid
    private List<ScheduleTaskInput> tasks = new ArrayList<>();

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

    public String getProjectStatus() {
        return projectStatus;
    }

    public void setProjectStatus(String projectStatus) {
        this.projectStatus = projectStatus;
    }

    public String getExpectedDeadline() {
        return expectedDeadline;
    }

    public void setExpectedDeadline(String expectedDeadline) {
        this.expectedDeadline = expectedDeadline;
    }

    public List<ScheduleTaskInput> getTasks() {
        return tasks;
    }

    public void setTasks(List<ScheduleTaskInput> tasks) {
        this.tasks = tasks != null ? tasks : new ArrayList<>();
    }
}
