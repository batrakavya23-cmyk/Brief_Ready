package com.briefready.dto;

public class ImprovementSuggestionDto {

    private String title;
    private String action;
    private String priority;
    private String relatedTheme;

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public String getRelatedTheme() {
        return relatedTheme;
    }

    public void setRelatedTheme(String relatedTheme) {
        this.relatedTheme = relatedTheme;
    }
}
