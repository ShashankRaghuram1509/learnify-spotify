package com.learnify.common.storage;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.BucketAlreadyExistsException;
import software.amazon.awssdk.services.s3.model.BucketAlreadyOwnedByYouException;
import software.amazon.awssdk.services.s3.model.CORSRule;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.S3Exception;

/**
 * Prepares the local S3-compatible bucket (RustFS in Docker Compose). Registered by {@link StorageConfig} only when
 * learnify.storage.auto-create-bucket=true; never enabled on AWS.
 */
@Slf4j
@RequiredArgsConstructor
public class LocalBucketBootstrap implements ApplicationRunner {

    private final S3Client s3Client;
    private final StorageProperties properties;

    @Override
    public void run(ApplicationArguments args) {
        String bucket = properties.getBucket();
        try {
            ensureBucket(bucket);
            String policy = """
                    {"Version":"2012-10-17","Statement":[{"Sid":"PublicMedia","Effect":"Allow","Principal":"*",\
                    "Action":["s3:GetObject"],"Resource":["arn:aws:s3:::%s/public/*"]}]}""".formatted(bucket);
            s3Client.putBucketPolicy(b -> b.bucket(bucket).policy(policy));
            s3Client.putBucketCors(b -> b.bucket(bucket).corsConfiguration(c -> c.corsRules(CORSRule.builder()
                    .allowedOrigins("*")
                    .allowedMethods("GET", "PUT", "HEAD")
                    .allowedHeaders("*")
                    .exposeHeaders("ETag")
                    .maxAgeSeconds(3600)
                    .build())));
            log.info("Local bucket {} is ready", bucket);
        } catch (S3Exception e) {
            log.warn("Could not fully prepare local bucket {}: {}", bucket, e.awsErrorDetails() == null ? e.getMessage() : e.awsErrorDetails().errorMessage());
        } catch (RuntimeException e) {
            log.warn("Could not prepare local bucket {}: {}", bucket, e.getMessage());
        }
    }

    private void ensureBucket(String bucket) {
        try {
            s3Client.headBucket(b -> b.bucket(bucket));
        } catch (NoSuchBucketException e) {
            create(bucket);
        } catch (S3Exception e) {
            if (e.statusCode() != 404) {
                throw e;
            }
            create(bucket);
        }
    }

    private void create(String bucket) {
        try {
            s3Client.createBucket(b -> b.bucket(bucket));
            log.info("Created local bucket {}", bucket);
        } catch (BucketAlreadyOwnedByYouException | BucketAlreadyExistsException e) {
            log.debug("Bucket {} was created concurrently", bucket);
        }
    }
}
