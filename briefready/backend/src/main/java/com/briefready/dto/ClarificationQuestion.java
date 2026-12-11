package com.briefready.dto;

public class ClarificationQuestion {

    private String question;
    private String priority;
    private String relatedRequirementTitle;
    private String reason;

    public ClarificationQuestion() {
    }

    public ClarificationQuestion(String question, String priority, String relatedRequirementTitle, String reason) {
        this.question = question;
        this.priority = priority;
        this.relatedRequirementTitle = relatedRequirementTitle;
        this.reason = reason;
    }

    public String getQuestion() {
        return question;
    }

    public void setQuestion(String question) {
        this.question = question;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public String getRelatedRequirementTitle() {
        return relatedRequirementTitle;
    }

    public void setRelatedRequirementTitle(String relatedRequirementTitle) {
        this.relatedRequirementTitle = relatedRequirementTitle;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
