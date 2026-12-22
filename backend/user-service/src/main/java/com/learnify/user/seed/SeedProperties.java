package com.learnify.user.seed;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.seed")
public class SeedProperties {

    /** Creates demo admin/teacher/student accounts. Local development only. */
    private boolean demoData;

    /** Password for the demo accounts (see .env.example). */
    private String demoPassword;

    /** First admin account for a fresh environment; created only if no account with this email exists. */
    private String bootstrapAdminEmail;

    private String bootstrapAdminPassword;
}
