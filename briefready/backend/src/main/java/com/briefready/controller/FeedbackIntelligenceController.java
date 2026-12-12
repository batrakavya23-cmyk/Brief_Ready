package com.briefready.controller;

import com.briefready.dto.FeedbackIntelligenceRequest;
import com.briefready.dto.FeedbackIntelligenceResponse;
import com.briefready.service.GeminiFeedbackMarketingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class FeedbackIntelligenceController {

    private final GeminiFeedbackMarketingService feedbackService;

    public FeedbackIntelligenceController(GeminiFeedbackMarketingService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @PostMapping("/ai/feedback/analyze")
    public ResponseEntity<FeedbackIntelligenceResponse> analyzeFeedback(
            @Valid @RequestBody FeedbackIntelligenceRequest request) {
        return ResponseEntity.ok(feedbackService.analyzeFeedback(request));
    }
}
