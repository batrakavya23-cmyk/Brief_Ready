package com.briefready.dto;

import java.util.ArrayList;
import java.util.List;

public class ScheduledTaskDto {

    private String projectId;
    private String taskId;
    private String phaseId;
    private String title;
    private String priority;
    private String status;
    private double estimatedHours;
    private Integer executionOrder;
    private String scheduledStart;
    private String scheduledEnd;
    private boolean splitAcrossDays;
    private boolean schedulable;
    private String unschedulableReason;
    private String scheduleReason;
    private List<ScheduleDayAllocationDto> dailyAllocations = new ArrayList<>();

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

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public double getEstimatedHours() {
        return estimatedHours;
    }

    public void setEstimatedHours(double estimatedHours) {
        this.estimatedHours = estimatedHours;
    }

    public Integer getExecutionOrder() {
        return executionOrder;
    }

    public void setExecutionOrder(Integer executionOrder) {
        this.executionOrder = executionOrder;
    }

    public String getScheduledStart() {
        return scheduledStart;
    }

    public void setScheduledStart(String scheduledStart) {
        this.scheduledStart = scheduledStart;
    }

    public String getScheduledEnd() {
        return scheduledEnd;
    }

    public void setScheduledEnd(String scheduledEnd) {
        this.scheduledEnd = scheduledEnd;
    }

    public boolean isSplitAcrossDays() {
        return splitAcrossDays;
    }

    public void setSplitAcrossDays(boolean splitAcrossDays) {
        this.splitAcrossDays = splitAcrossDays;
    }

    public boolean isSchedulable() {
        return schedulable;
    }

    public void setSchedulable(boolean schedulable) {
        this.schedulable = schedulable;
    }

    public String getUnschedulableReason() {
        return unschedulableReason;
    }

    public void setUnschedulableReason(String unschedulableReason) {
        this.unschedulableReason = unschedulableReason;
    }

    public String getScheduleReason() {
        return scheduleReason;
    }

    public void setScheduleReason(String scheduleReason) {
        this.scheduleReason = scheduleReason;
    }

    public List<ScheduleDayAllocationDto> getDailyAllocations() {
        return dailyAllocations;
    }

    public void setDailyAllocations(List<ScheduleDayAllocationDto> dailyAllocations) {
        this.dailyAllocations = dailyAllocations != null ? dailyAllocations : new ArrayList<>();
    }
}
