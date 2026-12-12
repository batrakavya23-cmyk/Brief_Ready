package com.briefready.dto;

import java.util.ArrayList;
import java.util.List;

public class ScheduleResponse {

    private String generatedAt;
    private String planningStartDate;
    private double weeklyCapacityHours;
    private double dailyCapacityHours;
    private List<String> workingDays = new ArrayList<>();
    private List<String> blockedDates = new ArrayList<>();
    private double totalRemainingHours;
    private int scheduledTaskCount;
    private int unscheduledTaskCount;
    private int overloadedWeekCount;
    private int atRiskProjectCount;
    private String projectedCompletionDate;
    private List<ScheduleWeekSummary> weeks = new ArrayList<>();
    private List<ScheduleProjectSummary> projectSummaries = new ArrayList<>();
    private List<ScheduledTaskDto> taskSchedules = new ArrayList<>();
    private List<ScheduleWarningDto> warnings = new ArrayList<>();

    public String getGeneratedAt() {
        return generatedAt;
    }

    public void setGeneratedAt(String generatedAt) {
        this.generatedAt = generatedAt;
    }

    public String getPlanningStartDate() {
        return planningStartDate;
    }

    public void setPlanningStartDate(String planningStartDate) {
        this.planningStartDate = planningStartDate;
    }

    public double getWeeklyCapacityHours() {
        return weeklyCapacityHours;
    }

    public void setWeeklyCapacityHours(double weeklyCapacityHours) {
        this.weeklyCapacityHours = weeklyCapacityHours;
    }

    public double getDailyCapacityHours() {
        return dailyCapacityHours;
    }

    public void setDailyCapacityHours(double dailyCapacityHours) {
        this.dailyCapacityHours = dailyCapacityHours;
    }

    public List<String> getWorkingDays() {
        return workingDays;
    }

    public void setWorkingDays(List<String> workingDays) {
        this.workingDays = workingDays != null ? workingDays : new ArrayList<>();
    }

    public List<String> getBlockedDates() {
        return blockedDates;
    }

    public void setBlockedDates(List<String> blockedDates) {
        this.blockedDates = blockedDates != null ? blockedDates : new ArrayList<>();
    }

    public double getTotalRemainingHours() {
        return totalRemainingHours;
    }

    public void setTotalRemainingHours(double totalRemainingHours) {
        this.totalRemainingHours = totalRemainingHours;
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

    public int getOverloadedWeekCount() {
        return overloadedWeekCount;
    }

    public void setOverloadedWeekCount(int overloadedWeekCount) {
        this.overloadedWeekCount = overloadedWeekCount;
    }

    public int getAtRiskProjectCount() {
        return atRiskProjectCount;
    }

    public void setAtRiskProjectCount(int atRiskProjectCount) {
        this.atRiskProjectCount = atRiskProjectCount;
    }

    public String getProjectedCompletionDate() {
        return projectedCompletionDate;
    }

    public void setProjectedCompletionDate(String projectedCompletionDate) {
        this.projectedCompletionDate = projectedCompletionDate;
    }

    public List<ScheduleWeekSummary> getWeeks() {
        return weeks;
    }

    public void setWeeks(List<ScheduleWeekSummary> weeks) {
        this.weeks = weeks != null ? weeks : new ArrayList<>();
    }

    public List<ScheduleProjectSummary> getProjectSummaries() {
        return projectSummaries;
    }

    public void setProjectSummaries(List<ScheduleProjectSummary> projectSummaries) {
        this.projectSummaries = projectSummaries != null ? projectSummaries : new ArrayList<>();
    }

    public List<ScheduledTaskDto> getTaskSchedules() {
        return taskSchedules;
    }

    public void setTaskSchedules(List<ScheduledTaskDto> taskSchedules) {
        this.taskSchedules = taskSchedules != null ? taskSchedules : new ArrayList<>();
    }

    public List<ScheduleWarningDto> getWarnings() {
        return warnings;
    }

    public void setWarnings(List<ScheduleWarningDto> warnings) {
        this.warnings = warnings != null ? warnings : new ArrayList<>();
    }
}
