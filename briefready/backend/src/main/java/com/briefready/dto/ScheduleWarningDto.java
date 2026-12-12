package com.briefready.dto;

public class ScheduleWarningDto {

    private String code;
    private String severity;
    private String projectId;
    private String taskId;
    private String weekStart;
    private String message;

    public ScheduleWarningDto() {
    }

    public ScheduleWarningDto(String code, String severity, String projectId, String taskId, String weekStart, String message) {
        this.code = code;
        this.severity = severity;
        this.projectId = projectId;
        this.taskId = taskId;
        this.weekStart = weekStart;
        this.message = message;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getSeverity() {
        return severity;
    }

    public void setSeverity(String severity) {
        this.severity = severity;
    }

    public String getProjectId() {
        return projectId;
    }

    public void setProjectId(String projectId) {
        this.projectId = projectId;
    }

    public String getTaskId() {
        return taskId;
    }

    public void setTaskId(String taskId) {
        this.taskId = taskId;
    }

    public String getWeekStart() {
        return weekStart;
    }

    public void setWeekStart(String weekStart) {
        this.weekStart = weekStart;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
