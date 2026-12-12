package com.briefready.dto;

public class ScheduleWeekSummary {

    private String weekStart;
    private String weekEnd;
    private int workingDayCount;
    private double capacityHours;
    private double allocatedHours;
    private int utilizationPercent;
    private double deadlineDemandHours;
    private boolean overloaded;
    private String overloadReason;

    public String getWeekStart() {
        return weekStart;
    }

    public void setWeekStart(String weekStart) {
        this.weekStart = weekStart;
    }

    public String getWeekEnd() {
        return weekEnd;
    }

    public void setWeekEnd(String weekEnd) {
        this.weekEnd = weekEnd;
    }

    public int getWorkingDayCount() {
        return workingDayCount;
    }

    public void setWorkingDayCount(int workingDayCount) {
        this.workingDayCount = workingDayCount;
    }

    public double getCapacityHours() {
        return capacityHours;
    }

    public void setCapacityHours(double capacityHours) {
        this.capacityHours = capacityHours;
    }

    public double getAllocatedHours() {
        return allocatedHours;
    }

    public void setAllocatedHours(double allocatedHours) {
        this.allocatedHours = allocatedHours;
    }

    public int getUtilizationPercent() {
        return utilizationPercent;
    }

    public void setUtilizationPercent(int utilizationPercent) {
        this.utilizationPercent = utilizationPercent;
    }

    public double getDeadlineDemandHours() {
        return deadlineDemandHours;
    }

    public void setDeadlineDemandHours(double deadlineDemandHours) {
        this.deadlineDemandHours = deadlineDemandHours;
    }

    public boolean isOverloaded() {
        return overloaded;
    }

    public void setOverloaded(boolean overloaded) {
        this.overloaded = overloaded;
    }

    public String getOverloadReason() {
        return overloadReason;
    }

    public void setOverloadReason(String overloadReason) {
        this.overloadReason = overloadReason;
    }
}
