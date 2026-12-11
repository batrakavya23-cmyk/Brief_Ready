package com.briefready.controller;

import com.briefready.dto.TaskPlanRequest;
import com.briefready.dto.TaskPlanResponse;
import com.briefready.service.GeminiTaskPlanService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class TaskPlanController {

    private final GeminiTaskPlanService taskPlanService;

    public TaskPlanController(GeminiTaskPlanService taskPlanService) {
        this.taskPlanService = taskPlanService;
    }

    @PostMapping("/ai/task-plan/generate")
    public ResponseEntity<TaskPlanResponse> generateTaskPlan(@Valid @RequestBody TaskPlanRequest request) {
        return ResponseEntity.ok(taskPlanService.generateTaskPlan(request));
    }
}
