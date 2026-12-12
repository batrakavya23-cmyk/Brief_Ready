package com.briefready.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.ArrayList;
import java.util.List;

public class ScheduleRequest {

    @Size(max = 32, message = "Planning start date is too long.")
    private String planningStartDate;

    @NotNull(message = "Weekly capacity hours is required.")
    @DecimalMin(value = "1.0", message = "Weekly capacity hours must be at least 1 hour.")
    @DecimalMax(value = "168.0", message = "Weekly capacity hours cannot exceed 168 hours.")
    private Double weeklyCapacityHours;

    @NotEmpty(message = "At least one working day is required.")
    private List<String> workingDays = new ArrayList<>();

    private List<String> blockedDates = new ArrayList<>();

    @NotNull(message = "Projects list is required.")
    @Valid
    private List<ScheduleProjectInput> projects = new ArrayList<>();

    public String getPlanningStartDate() {
        return planningStartDate;
    }

    public void setPlanningStartDate(String planningStartDate) {
        this.planningStartDate = planningStartDate;
    }

    public Double getWeeklyCapacityHours() {
        return weeklyCapacityHours;
    }

    public void setWeeklyCapacityHours(Double weeklyCapacityHours) {
        this.weeklyCapacityHours = weeklyCapacityHours;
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

    public List<ScheduleProjectInput> getProjects() {
        return projects;
    }

    public void setProjects(List<ScheduleProjectInput> projects) {
        this.projects = projects != null ? projects : new ArrayList<>();
    }
}
