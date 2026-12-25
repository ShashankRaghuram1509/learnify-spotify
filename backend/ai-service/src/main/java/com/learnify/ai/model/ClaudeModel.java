package com.learnify.ai.model;

import com.anthropic.client.AnthropicClient;
import com.anthropic.errors.AnthropicException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.models.messages.CacheControlEphemeral;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.TextBlock;
import com.anthropic.models.messages.TextBlockParam;
import com.learnify.common.web.ApiException;
import java.util.List;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;

/** Claude, through the Anthropic API or Amazon Bedrock. */
@Slf4j
class ClaudeModel implements AssistantModel {

    private static final long MAX_TOKENS = 8000;

    private final AnthropicClient client;
    private final String model;
    private final String fallbackModel;

    ClaudeModel(AnthropicClient client, String model, String fallbackModel) {
        this.client = client;
        this.model = model;
        this.fallbackModel = fallbackModel;
    }

    @Override
    public Answer answer(String instructions, String reference, List<Turn> turns) {
        try {
            Message message = ask(model, instructions, reference, turns);
            if (refused(message) && fallbackModel != null) {
                message = ask(fallbackModel, instructions, reference, turns);
            }
            if (refused(message)) {
                return answer("I can't help with that question. Ask me something about your course instead.", message);
            }
            String text = message.content().stream().flatMap(block -> block.text().stream()).map(TextBlock::text)
                    .collect(Collectors.joining()).trim();
            if (text.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "The assistant had no answer. Try asking in another way");
            }
            boolean cut = message.stopReason().filter(StopReason.MAX_TOKENS::equals).isPresent();
            return answer(cut ? text + "\n\n*(This answer was too long and is cut off. Ask me to continue.)*" : text, message);
        } catch (RateLimitException e) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The assistant is busy. Try again in a minute");
        } catch (AnthropicServiceException e) {
            log.error("The AI provider answered {}: {}", e.statusCode(), e.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The assistant is not available right now");
        } catch (AnthropicException e) {
            log.error("Could not reach the AI provider", e);
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The assistant is not available right now");
        }
    }

    private Message ask(String modelId, String instructions, String reference, List<Turn> turns) {
        // The instructions and lesson are equal for every question about a lesson, so the provider can cache them.
        TextBlockParam system = TextBlockParam.builder()
                .text(reference == null ? instructions : instructions + "\n\n" + reference)
                .cacheControl(CacheControlEphemeral.builder().build())
                .build();
        MessageCreateParams.Builder params = MessageCreateParams.builder()
                .model(modelId)
                .maxTokens(MAX_TOKENS)
                .outputConfig(OutputConfig.builder().effort(OutputConfig.Effort.LOW).build())
                .systemOfTextBlockParams(List.of(system));
        turns.forEach(turn -> {
            if (turn.fromUser()) {
                params.addUserMessage(turn.text());
            } else {
                params.addAssistantMessage(turn.text());
            }
        });
        return client.messages().create(params.build());
    }

    private static boolean refused(Message message) {
        return message.stopReason().filter(StopReason.REFUSAL::equals).isPresent();
    }

    private static Answer answer(String text, Message message) {
        return new Answer(text, message.usage().inputTokens(), message.usage().outputTokens());
    }
}
