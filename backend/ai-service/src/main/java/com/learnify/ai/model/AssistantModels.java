package com.learnify.ai.model;

import com.anthropic.bedrock.backends.BedrockBackend;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import java.time.Duration;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.regions.Region;

/** Builds the configured model. Without one the service runs and says that the assistant is not available. */
@Slf4j
@Component
public class AssistantModels {

    /** Below the 60 seconds after which the load balancer and CDN give up on a request. */
    private static final Duration TIMEOUT = Duration.ofSeconds(50);

    private final AssistantModel model;

    public AssistantModels(AiProperties properties) {
        this.model = create(properties);
        if (model == null) {
            log.warn("AI provider '{}' is not set up; the assistant is off", properties.getProvider());
        } else {
            log.info("AI provider: {} ({})", properties.getProvider(), model.real() ? properties.getModel() : "test answers");
        }
    }

    public Optional<AssistantModel> active() {
        return Optional.ofNullable(model);
    }

    private static AssistantModel create(AiProperties p) {
        String fallback = StringUtils.hasText(p.getFallbackModel()) ? p.getFallbackModel() : null;
        return switch (p.getProvider()) {
            case "simulated" -> new SimulatedModel();
            case "anthropic" -> !StringUtils.hasText(p.getApiKey()) ? null
                    : new ClaudeModel(AnthropicOkHttpClient.builder().apiKey(p.getApiKey()).timeout(TIMEOUT).maxRetries(1).build(),
                            p.getModel(), fallback);
            case "bedrock" -> new ClaudeModel(AnthropicOkHttpClient.builder()
                    .backend(BedrockBackend.builder().fromEnv().region(Region.of(p.getRegion())).build())
                    .timeout(TIMEOUT).maxRetries(1).build(),
                    p.getBedrockPrefix() + p.getModel(), fallback == null ? null : p.getBedrockPrefix() + fallback);
            default -> null;
        };
    }
}
