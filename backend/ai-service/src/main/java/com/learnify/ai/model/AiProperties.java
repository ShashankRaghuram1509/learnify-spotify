package com.learnify.ai.model;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.ai")
public class AiProperties {

    /** bedrock, anthropic, simulated or none. */
    private String provider = "none";
    private String apiKey;
    private String region = "ap-south-1";
    private String model = "claude-opus-5-6";
    private String fallbackModel = "claude-opus-4-8";
    private String bedrockPrefix = "global.anthropic.";

    /** Questions one person may ask per day. */
    private int dailyLimit = 50;
}
