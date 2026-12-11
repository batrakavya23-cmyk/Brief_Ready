package com.briefready.controller;

import com.briefready.config.GeminiConfig;
import com.briefready.dto.RequirementAnalysisRequest;
import com.briefready.dto.RequirementAnalysisResponse;
import com.briefready.service.GeminiRequirementService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class RequirementAnalysisController {

    private final GeminiRequirementService requirementService;
    private final GeminiConfig geminiConfig;

    public RequirementAnalysisController(GeminiRequirementService requirementService, GeminiConfig geminiConfig) {
        this.requirementService = requirementService;
        this.geminiConfig = geminiConfig;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", "UP");
        body.put("service", "briefready-backend");
        body.put("geminiConfigured", geminiConfig.isConfigured());
        body.put("model", geminiConfig.getModel());
        body.put("apiSurface", geminiConfig.resolveApiSurface());
        body.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(body);
    }

    @PostMapping("/ai/requirements/analyze")
    public ResponseEntity<RequirementAnalysisResponse> analyzeRequirements(
            @Valid @RequestBody RequirementAnalysisRequest request) {
        return ResponseEntity.ok(requirementService.analyze(request));
    }
}
