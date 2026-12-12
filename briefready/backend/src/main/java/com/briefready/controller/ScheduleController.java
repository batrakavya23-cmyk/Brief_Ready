package com.briefready.controller;

import com.briefready.dto.ScheduleRequest;
import com.briefready.dto.ScheduleResponse;
import com.briefready.service.WorkloadSchedulingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ScheduleController {

    private final WorkloadSchedulingService schedulingService;

    public ScheduleController(WorkloadSchedulingService schedulingService) {
        this.schedulingService = schedulingService;
    }

    @PostMapping("/schedule/plan")
    public ResponseEntity<ScheduleResponse> buildSchedule(@Valid @RequestBody ScheduleRequest request) {
        return ResponseEntity.ok(schedulingService.computeSchedule(request));
    }
}
