package com.learnify.common.messaging;

import java.util.UUID;

/**
 * Implemented by services that hold personal data. Called once, inside a transaction, after a user closes their account.
 */
public interface UserDataEraser {

    void erase(UUID userId);
}
