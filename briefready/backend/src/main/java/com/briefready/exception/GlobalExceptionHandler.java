package com.briefready.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex,
                                                                HttpServletRequest request) {
        String details = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .collect(Collectors.joining("; "));
        return build(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                details.isBlank() ? "Invalid request payload." : details, request);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex,
                                                                HttpServletRequest request) {
        return build(HttpStatus.BAD_REQUEST, "MALFORMED_JSON",
                "Request body must be valid JSON.", request);
    }

    @ExceptionHandler(GeminiConfigurationException.class)
    public ResponseEntity<Map<String, Object>> handleMissingConfig(GeminiConfigurationException ex,
                                                                   HttpServletRequest request) {
        log.warn("Gemini configuration missing or invalid for {}", request.getRequestURI());
        return build(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_NOT_CONFIGURED", ex.getMessage(), request);
    }

    @ExceptionHandler(GeminiApiException.class)
    public ResponseEntity<Map<String, Object>> handleGeminiApi(GeminiApiException ex,
                                                               HttpServletRequest request) {
        log.warn("Gemini upstream error [{}] httpStatus={} upstreamHttpStatus={} googleStatus={} apiSurface={} model={} detail={}",
                ex.getErrorCode(),
                ex.getStatus().value(),
                ex.getUpstreamHttpStatus(),
                ex.getGoogleErrorStatus(),
                ex.getApiSurface(),
                ex.getModel(),
                ex.getMessage());

        Map<String, Object> body = baseBody(ex.getStatus(), ex.getErrorCode(), ex.getMessage(), request);
        if (ex.getUpstreamHttpStatus() > 0) {
            body.put("upstreamHttpStatus", ex.getUpstreamHttpStatus());
        }
        if (!ex.getGoogleErrorStatus().isEmpty()) {
            body.put("googleStatus", ex.getGoogleErrorStatus());
        }
        if (!ex.getApiSurface().isEmpty()) {
            body.put("apiSurface", ex.getApiSurface());
        }
        if (!ex.getModel().isEmpty()) {
            body.put("model", ex.getModel());
        }
        return ResponseEntity.status(ex.getStatus()).body(body);
    }

    @ExceptionHandler(InvalidModelOutputException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidOutput(InvalidModelOutputException ex,
                                                                   HttpServletRequest request) {
        log.warn("Invalid model output rejected: {}", ex.getMessage());
        return build(HttpStatus.BAD_GATEWAY, "INVALID_MODEL_OUTPUT", ex.getMessage(), request);
    }

    @ExceptionHandler(ScopeApprovalException.class)
    public ResponseEntity<Map<String, Object>> handleScopeApproval(ScopeApprovalException ex,
                                                                   HttpServletRequest request) {
        log.warn("Scope approval precondition failed [{}]: {}", ex.getErrorCode(), ex.getMessage());
        return build(ex.getStatus(), ex.getErrorCode(), ex.getMessage(), request);
    }

    @ExceptionHandler(ScheduleValidationException.class)
    public ResponseEntity<Map<String, Object>> handleScheduleValidation(ScheduleValidationException ex,
                                                                        HttpServletRequest request) {
        log.warn("Schedule request validation failed: {}", ex.getMessage());
        return build(HttpStatus.BAD_REQUEST, "INVALID_SCHEDULE_INPUT", ex.getMessage(), request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleUnexpected(Exception ex,
                                                                HttpServletRequest request) {
        log.error("Unexpected error handling {} ({})", request.getRequestURI(), ex.getClass().getSimpleName());
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR",
                "An unexpected server error occurred while processing the request.", request);
    }

    private ResponseEntity<Map<String, Object>> build(HttpStatus status, String code,
                                                      String message, HttpServletRequest request) {
        return ResponseEntity.status(status).body(baseBody(status, code, message, request));
    }

    private Map<String, Object> baseBody(HttpStatus status, String code,
                                         String message, HttpServletRequest request) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("status", status.value());
        body.put("error", code);
        body.put("message", message);
        body.put("path", request.getRequestURI());
        return body;
    }
}
