package com.briefready.dto;

import java.util.ArrayList;
import java.util.List;

public class RequirementAnalysisResponse {

    private String projectSummary;
    private List<RequirementItem> requirements = new ArrayList<>();
    private List<ClarificationQuestion> clarificationQuestions = new ArrayList<>();
    private String analysisNotes;
    private String model;
    private String analyzedAt;

    public String getProjectSummary() {
        return projectSummary;
    }

    public void setProjectSummary(String projectSummary) {
        this.projectSummary = projectSummary;
    }

    public List<RequirementItem> getRequirements() {
        return requirements;
    }

    public void setRequirements(List<RequirementItem> requirements) {
        this.requirements = requirements;
    }

    public List<ClarificationQuestion> getClarificationQuestions() {
        return clarificationQuestions;
    }

    public void setClarificationQuestions(List<ClarificationQuestion> clarificationQuestions) {
        this.clarificationQuestions = clarificationQuestions;
    }

    public String getAnalysisNotes() {
        return analysisNotes;
    }

    public void setAnalysisNotes(String analysisNotes) {
        this.analysisNotes = analysisNotes;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getAnalyzedAt() {
        return analyzedAt;
    }

    public void setAnalyzedAt(String analyzedAt) {
        this.analyzedAt = analyzedAt;
    }
}
