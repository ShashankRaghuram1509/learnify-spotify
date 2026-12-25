package com.learnify.placement.boards;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.job-boards")
public class JobBoardProperties {

    private String adzunaAppId;
    private String adzunaApiKey;
    private String rapidapiKey;
}
