package com.briefready.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

import java.util.Locale;
import java.util.Set;

@Configuration
public class GeminiConfig {

    public static final String DEFAULT_MODEL = "gemini-4-hydrogen";
    public static final String API_SURFACE_GENERATE_CONTENT = "GenerateContent";
    public static final String API_SURFACE_INTERACTIONS = "Interactions";

    private static final Set<String> SUPPORTED_THINKING_LEVELS = Set.of("LOW", "MEDIUM", "HIGH", "XHIGH");

    private final String apiKey;
    private final String model;
    private final String apiSurfacePreference;
    private final String thinkingLevel;

    public GeminiConfig(
            @Value("${briefready.gemini.api-key:}") String apiKey,
            @Value("${briefready.gemini.model:" + DEFAULT_MODEL + "}") String model,
            @Value("${briefready.gemini.api-surface:auto}") String apiSurfacePreference,
            @Value("${briefready.gemini.thinking-level:}") String thinkingLevel) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = (model == null || model.trim().isEmpty()) ? DEFAULT_MODEL : model.trim();
        this.apiSurfacePreference = apiSurfacePreference == null ? "auto" : apiSurfacePreference.trim().toLowerCase(Locale.ROOT);
        String lvl = thinkingLevel == null ? "" : thinkingLevel.trim().toUpperCase(Locale.ROOT);
        this.thinkingLevel = SUPPORTED_THINKING_LEVELS.contains(lvl) ? lvl : "";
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

    public String getThinkingLevel() {
        return thinkingLevel;
    }

    /**
     * Google AI Studio / express-mode API keys without GCP project configuration
     * use the Gemini Developer API GenerateContent endpoint. Interactions API is
     * only selected if explicitly requested via GEMINI_API_SURFACE=interactions.
     */
    public String resolveApiSurface() {
        if ("interactions".equals(apiSurfacePreference)) {
            return API_SURFACE_INTERACTIONS;
        }
        return API_SURFACE_GENERATE_CONTENT;
    }
}
