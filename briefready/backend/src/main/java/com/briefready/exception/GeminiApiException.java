package com.briefready.exception;

import org.springframework.http.HttpStatus;

public class GeminiApiException extends RuntimeException {

    private final HttpStatus status;
    private final String errorCode;
    private final int upstreamHttpStatus;
    private final String googleErrorStatus;
    private final String apiSurface;
    private final String model;

    public GeminiApiException(HttpStatus status, String errorCode, String message) {
        this(status, errorCode, message, null, 0, "", "", "");
    }

    public GeminiApiException(HttpStatus status,
                              String errorCode,
                              String message,
                              Throwable cause,
                              int upstreamHttpStatus,
                              String googleErrorStatus,
                              String apiSurface,
                              String model) {
        super(message, cause);
        this.status = status;
        this.errorCode = errorCode;
        this.upstreamHttpStatus = upstreamHttpStatus;
        this.googleErrorStatus = googleErrorStatus == null ? "" : googleErrorStatus;
        this.apiSurface = apiSurface == null ? "" : apiSurface;
        this.model = model == null ? "" : model;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public int getUpstreamHttpStatus() {
        return upstreamHttpStatus;
    }

    public String getGoogleErrorStatus() {
        return googleErrorStatus;
    }

    public String getApiSurface() {
        return apiSurface;
    }

    public String getModel() {
        return model;
    }
}
