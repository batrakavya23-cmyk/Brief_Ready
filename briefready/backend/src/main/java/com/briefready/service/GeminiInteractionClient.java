package com.briefready.service;

import com.briefready.config.GeminiConfig;
import com.briefready.exception.GeminiApiException;
import com.briefready.exception.GeminiConfigurationException;
import com.briefready.exception.InvalidModelOutputException;
import com.google.genai.Client;
import com.google.genai.errors.ApiException;
import com.google.genai.errors.GenAiIOException;
import com.google.genai.gaos.models.errors.GaosBaseException;
import com.google.genai.gaos.models.interactions.CreateModelInteraction;
import com.google.genai.gaos.models.interactions.CreateModelInteractionResponseFormat;
import com.google.genai.gaos.models.interactions.GenerationConfig;
import com.google.genai.gaos.models.interactions.Interaction;
import com.google.genai.gaos.models.interactions.InteractionsInput;
import com.google.genai.gaos.models.interactions.ResponseFormat;
import com.google.genai.gaos.models.operations.CreateInteractionRequestBody;
import com.google.genai.gaos.models.operations.CreateInteractionResponse;
import com.google.genai.types.Content;
import com.google.genai.types.GenerateContentConfig;
import com.google.genai.types.GenerateContentResponse;
import com.google.genai.types.Part;
import com.google.genai.types.Schema;
import com.google.genai.types.ThinkingConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.regex.Pattern;

@Component
public class GeminiInteractionClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiInteractionClient.class);
    private static final Pattern SECRET_PATTERN = Pattern.compile("AIza[0-9A-Za-z_\\-]{15,}");

    private final GeminiConfig geminiConfig;
    private volatile Client cachedClient;

    public GeminiInteractionClient(GeminiConfig geminiConfig) {
        this.geminiConfig = geminiConfig;
    }

    public String getModel() {
        return geminiConfig.getModel();
    }

    public String getApiSurface() {
        return geminiConfig.resolveApiSurface();
    }

    public String generatePlainText(String userPrompt) {
        ensureConfigured();
        String model = geminiConfig.getModel();
        String apiSurface = geminiConfig.resolveApiSurface();

        try {
            Client client = getOrCreateClient();
            if (GeminiConfig.API_SURFACE_INTERACTIONS.equals(apiSurface)) {
                CreateModelInteraction params = CreateModelInteraction.builder()
                        .model(model)
                        .input(InteractionsInput.of(userPrompt))
                        .build();
                CreateInteractionResponse response = client.interactions.create(CreateInteractionRequestBody.of(params));
                Interaction interaction = response.interaction()
                        .orElseThrow(() -> new InvalidModelOutputException("Gemini did not return an interaction payload."));
                String outputText = interaction.outputText().orElse("");
                if (outputText.isBlank()) {
                    throw new InvalidModelOutputException("Gemini returned an empty model output.");
                }
                return outputText;
            }

            GenerateContentConfig.Builder configBuilder = GenerateContentConfig.builder()
                    .temperature(0.1f);
            applySupportedThinkingConfig(configBuilder);

            GenerateContentResponse response = client.models.generateContent(model, userPrompt, configBuilder.build());
            String text = response.text();
            if (text == null || text.isBlank()) {
                throw new InvalidModelOutputException("Gemini returned an empty model output.");
            }
            return text;
        } catch (InvalidModelOutputException | GeminiConfigurationException | GeminiApiException ex) {
            throw ex;
        } catch (ApiException ex) {
            throw mapApiException(ex, apiSurface, model);
        } catch (GenAiIOException ex) {
            log.warn("Network failure communicating with Gemini API surface={} model={}", apiSurface, model);
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "GEMINI_NETWORK_ERROR",
                    "Failed to connect to the Gemini API (" + apiSurface + "). Check network connectivity and try again.",
                    ex,
                    0,
                    "NETWORK_ERROR",
                    apiSurface,
                    model
            );
        } catch (Exception ex) {
            log.error("Unexpected failure during Gemini {} call ({}): {}", apiSurface, ex.getClass().getSimpleName(), sanitizeMessage(ex.getMessage()));
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "GEMINI_CALL_FAILED",
                    "Unable to complete the AI request with Gemini (" + apiSurface + ").",
                    ex,
                    0,
                    ex.getClass().getSimpleName(),
                    apiSurface,
                    model
            );
        }
    }

    public String generateStructuredJson(String systemInstruction,
                                         String userPrompt,
                                         Schema responseSchema,
                                         Map<String, Object> fallbackSchemaMap) {
        ensureConfigured();
        String model = geminiConfig.getModel();
        String apiSurface = geminiConfig.resolveApiSurface();

        try {
            Client client = getOrCreateClient();
            if (GeminiConfig.API_SURFACE_INTERACTIONS.equals(apiSurface)) {
                CreateModelInteraction params = CreateModelInteraction.builder()
                        .model(model)
                        .systemInstruction(systemInstruction)
                        .input(InteractionsInput.of(userPrompt))
                        .responseMimeType("application/json")
                        .responseFormat(CreateModelInteractionResponseFormat.of(ResponseFormat.of(fallbackSchemaMap)))
                        .generationConfig(GenerationConfig.builder()
                                .temperature(0.1f)
                                .build())
                        .build();

                CreateInteractionResponse response = client.interactions.create(CreateInteractionRequestBody.of(params));
                Interaction interaction = response.interaction()
                        .orElseThrow(() -> new InvalidModelOutputException("Gemini did not return an interaction payload."));

                String outputText = interaction.outputText().orElse("");
                if (outputText.isBlank()) {
                    throw new InvalidModelOutputException("Gemini returned an empty model output.");
                }
                return outputText;
            }

            GenerateContentConfig.Builder configBuilder = GenerateContentConfig.builder()
                    .systemInstruction(Content.fromParts(Part.fromText(systemInstruction)))
                    .responseMimeType("application/json")
                    .responseSchema(responseSchema)
                    .temperature(0.1f);
            applySupportedThinkingConfig(configBuilder);

            GenerateContentResponse response = client.models.generateContent(model, userPrompt, configBuilder.build());
            String outputText = response.text();
            if (outputText == null || outputText.isBlank()) {
                throw new InvalidModelOutputException("Gemini returned an empty model output.");
            }
            return outputText;
        } catch (InvalidModelOutputException | GeminiConfigurationException | GeminiApiException ex) {
            throw ex;
        } catch (ApiException ex) {
            throw mapApiException(ex, apiSurface, model);
        } catch (GenAiIOException ex) {
            log.warn("Network failure communicating with Gemini API surface={} model={}", apiSurface, model);
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "GEMINI_NETWORK_ERROR",
                    "Failed to connect to the Gemini API (" + apiSurface + "). Check network connectivity and try again.",
                    ex,
                    0,
                    "NETWORK_ERROR",
                    apiSurface,
                    model
            );
        } catch (Exception ex) {
            log.error("Unexpected failure during Gemini {} call ({}): {}", apiSurface, ex.getClass().getSimpleName(), sanitizeMessage(ex.getMessage()));
            throw new GeminiApiException(
                    HttpStatus.BAD_GATEWAY,
                    "GEMINI_CALL_FAILED",
                    "Unable to complete the AI request with Gemini (" + apiSurface + ").",
                    ex,
                    0,
                    ex.getClass().getSimpleName(),
                    apiSurface,
                    model
            );
        }
    }

    private void applySupportedThinkingConfig(GenerateContentConfig.Builder configBuilder) {
        String level = geminiConfig.getThinkingLevel();
        if (!level.isEmpty()) {
            // Never set thinkingBudget or MINIMAL on gemini-4-hydrogen; only LOW/MEDIUM/HIGH/XHIGH
            configBuilder.thinkingConfig(ThinkingConfig.builder().thinkingLevel(level).build());
        }
    }

    private void ensureConfigured() {
        if (!geminiConfig.isConfigured()) {
            throw new GeminiConfigurationException(
                    "Gemini API key is not configured. Set the GEMINI_API_KEY environment variable before calling the AI endpoint."
            );
        }
    }

    private GeminiApiException mapApiException(ApiException ex, String apiSurface, String model) {
        int code = ex.code();
        String googleStatus = sanitizeMessage(ex.status());
        String rawDetail = ex.message();
        if ((rawDetail == null || rawDetail.isBlank()) && ex instanceof GaosBaseException gex) {
            rawDetail = gex.bodyAsString().orElse("");
        }
        String safeDetail = sanitizeMessage(rawDetail);

        if (code == 401 || code == 403) {
            String msg = "Gemini API authentication failed (" + apiSurface + ", HTTP " + code
                    + (googleStatus.isEmpty() ? "" : ", " + googleStatus) + ")"
                    + (safeDetail.isEmpty() ? ". Verify GEMINI_API_KEY." : ": " + safeDetail);
            return new GeminiApiException(HttpStatus.BAD_GATEWAY, "GEMINI_AUTH_ERROR", msg, ex, code, googleStatus, apiSurface, model);
        }
        if (code == 404) {
            String msg = "Gemini model or endpoint not found (" + apiSurface + ", model=" + model + ", HTTP 404)"
                    + (safeDetail.isEmpty() ? "." : ": " + safeDetail);
            return new GeminiApiException(HttpStatus.BAD_GATEWAY, "GEMINI_MODEL_NOT_FOUND", msg, ex, code, googleStatus, apiSurface, model);
        }
        if (code == 429) {
            String msg = "Gemini API rate limit reached (" + apiSurface + ", HTTP 429)"
                    + (safeDetail.isEmpty() ? ". Please wait briefly and try again." : ": " + safeDetail);
            return new GeminiApiException(HttpStatus.TOO_MANY_REQUESTS, "GEMINI_RATE_LIMIT", msg, ex, code, googleStatus, apiSurface, model);
        }
        if (code >= 400 && code < 500) {
            String msg = "Gemini rejected the AI request (" + apiSurface + ", HTTP " + code
                    + (googleStatus.isEmpty() ? "" : ", " + googleStatus) + ")"
                    + (safeDetail.isEmpty() ? "." : ": " + safeDetail);
            return new GeminiApiException(HttpStatus.BAD_REQUEST, "GEMINI_BAD_UPSTREAM_REQUEST", msg, ex, code, googleStatus, apiSurface, model);
        }
        String msg = "Gemini API returned an upstream server error (" + apiSurface + ", HTTP " + code
                + (googleStatus.isEmpty() ? "" : ", " + googleStatus) + ")"
                + (safeDetail.isEmpty() ? "." : ": " + safeDetail);
        return new GeminiApiException(HttpStatus.BAD_GATEWAY, "GEMINI_UPSTREAM_ERROR", msg, ex, code, googleStatus, apiSurface, model);
    }

    private String sanitizeMessage(String raw) {
        if (raw == null) return "";
        String cleaned = SECRET_PATTERN.matcher(raw).replaceAll("[REDACTED_KEY]")
                .replaceAll("\\s+", " ")
                .trim();
        return cleaned.length() > 400 ? cleaned.substring(0, 400) + "..." : cleaned;
    }

    private Client getOrCreateClient() {
        Client client = cachedClient;
        if (client == null) {
            synchronized (this) {
                client = cachedClient;
                if (client == null) {
                    client = Client.builder()
                            .apiKey(geminiConfig.getApiKey())
                            .build();
                    cachedClient = client;
                }
            }
        }
        return client;
    }
}
