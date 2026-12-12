package com.briefready.dto;

public class ScheduleProjectSummary {

    private String projectId;
    private String projectTitle;
    private String expectedDeadline;
    private boolean excludedCompleted;
    private double remainingHours;
    private int activeTaskCount;
    private int scheduledTaskCount;
    private int unscheduledTaskCount;
    private String projectedStart;
    private String projectedEnd;
    private String deadlineStatus;
    private Integer slackWorkingDays;
    private String deadlineMessage;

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

    public String getExpectedDeadline() {
        return expectedDeadline;
    }

    public void setExpectedDeadline(String expectedDeadline) {
        this.expectedDeadline = expectedDeadline;
    }

    public boolean isExcludedCompleted() {
        return excludedCompleted;
    }

    public void setExcludedCompleted(boolean excludedCompleted) {
        this.excludedCompleted = excludedCompleted;
    }

    public double getRemainingHours() {
        return remainingHours;
    }

    public void setRemainingHours(double remainingHours) {
        this.remainingHours = remainingHours;
    }

    public int getActiveTaskCount() {
        return activeTaskCount;
    }

    public void setActiveTaskCount(int activeTaskCount) {
        this.activeTaskCount = activeTaskCount;
    }

    public int getScheduledTaskCount() {
        return scheduledTaskCount;
    }

    public void setScheduledTaskCount(int scheduledTaskCount) {
        this.scheduledTaskCount = scheduledTaskCount;
    }

    public int getUnscheduledTaskCount() {
        return unscheduledTaskCount;
    }

    public void setUnscheduledTaskCount(int unscheduledTaskCount) {
        this.unscheduledTaskCount = unscheduledTaskCount;
    }

    public String getProjectedStart() {
        return projectedStart;
    }

    public void setProjectedStart(String projectedStart) {
        this.projectedStart = projectedStart;
    }

    public String getProjectedEnd() {
        return projectedEnd;
    }

    public void setProjectedEnd(String projectedEnd) {
        this.projectedEnd = projectedEnd;
    }

    public String getDeadlineStatus() {
        return deadlineStatus;
    }

    public void setDeadlineStatus(String deadlineStatus) {
        this.deadlineStatus = deadlineStatus;
    }

    public Integer getSlackWorkingDays() {
        return slackWorkingDays;
    }

    public void setSlackWorkingDays(Integer slackWorkingDays) {
        this.slackWorkingDays = slackWorkingDays;
    }

    public String getDeadlineMessage() {
        return deadlineMessage;
    }

    public void setDeadlineMessage(String deadlineMessage) {
        this.deadlineMessage = deadlineMessage;
    }
}
