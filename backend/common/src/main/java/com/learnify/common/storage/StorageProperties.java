package com.learnify.common.storage;

import java.time.Duration;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Object storage settings. On AWS only {@code bucket} and {@code region} are needed (credentials come from the
 * task role). Locally, MinIO is used through {@code endpoint}, {@code public-endpoint} and {@code path-style}.
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.storage")
public class StorageProperties {

    private String bucket;

    private String region = "ap-south-1";

    /** S3 API endpoint used by the service, for example http://minio:9000. Empty means AWS S3. */
    private String endpoint;

    /** Endpoint that browsers and phones can reach, used when signing URLs. Defaults to {@code endpoint}. */
    private String publicEndpoint;

    /** Base URL for objects under "public/", for example a CloudFront distribution. */
    private String publicBaseUrl;

    private boolean pathStyle;

    private String accessKey;

    private String secretKey;

    /**
     * Local development only: create the bucket on startup with public read access to "public/*" and open CORS.
     * On AWS the bucket, its policy and CORS rules are managed by Terraform.
     */
    private boolean autoCreateBucket;

    private Duration uploadUrlTtl = Duration.ofMinutes(15);

    /** For files that are opened once, such as hand-ins and resumes. */
    private Duration downloadUrlTtl = Duration.ofMinutes(10);

    /**
     * For course media. A player keeps requesting parts of a video from the same URL for as long as it is open, so this
     * covers a long study session.
     */
    private Duration mediaUrlTtl = Duration.ofHours(4);
}
