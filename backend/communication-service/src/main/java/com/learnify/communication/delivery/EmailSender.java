package com.learnify.communication.delivery;

/** Sends one email. Implementations throw when it was not accepted, and the queue tries again later. */
public interface EmailSender {

    void send(String to, String toName, String subject, String text, String html);
}
