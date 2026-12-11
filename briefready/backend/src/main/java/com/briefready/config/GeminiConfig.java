package com.briefready.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

@Configuration
public class GeminiConfig {

    public static final String DEFAULT_MODEL = "gemini-4-hydrogen";

    private final String apiKey;
    private final String model;

    public GeminiConfig(
            @Value("${briefready.gemini.api-key:}") String apiKey,
            @Value("${briefready.gemini.model:" + DEFAULT_MODEL + "}") String model) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = (model == null || model.trim().isEmpty()) ? DEFAULT_MODEL : model.trim();
    }

    public boolean isConfigured() {
        return !apiKey.isEmpty();
    }

    public String getApiKey() {
        return apiKey;
    }

    public String getModel() {
        return model;
    }
}
