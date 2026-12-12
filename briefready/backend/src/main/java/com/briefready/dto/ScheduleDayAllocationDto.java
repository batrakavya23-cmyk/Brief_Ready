package com.briefready.dto;

public class ScheduleDayAllocationDto {

    private String date;
    private double hours;

    public ScheduleDayAllocationDto() {
    }

    public ScheduleDayAllocationDto(String date, double hours) {
        this.date = date;
        this.hours = hours;
    }

    public String getDate() {
        return date;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public double getHours() {
        return hours;
    }

    public void setHours(double hours) {
        this.hours = hours;
    }
}
