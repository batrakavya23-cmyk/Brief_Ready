package com.briefready.dto;

public class TaskPhaseDto {

    private String phaseId;
    private String phaseName;
    private String description;

    public TaskPhaseDto() {
    }

    public TaskPhaseDto(String phaseId, String phaseName, String description) {
        this.phaseId = phaseId;
        this.phaseName = phaseName;
        this.description = description;
    }

    public String getPhaseId() {
        return phaseId;
    }

    public void setPhaseId(String phaseId) {
        this.phaseId = phaseId;
    }

    public String getPhaseName() {
        return phaseName;
    }

    public void setPhaseName(String phaseName) {
        this.phaseName = phaseName;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }
}
