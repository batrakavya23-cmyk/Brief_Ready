package com.briefready.dto;

public class SubtaskDto {

    private String subtaskId;
    private String title;

    public SubtaskDto() {
    }

    public SubtaskDto(String subtaskId, String title) {
        this.subtaskId = subtaskId;
        this.title = title;
    }

    public String getSubtaskId() {
        return subtaskId;
    }

    public void setSubtaskId(String subtaskId) {
        this.subtaskId = subtaskId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }
}
