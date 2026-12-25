package com.learnify.ai.model;

import java.util.List;

/** The language model behind the assistant. */
public interface AssistantModel {

    /**
     * @param instructions who the assistant is
     * @param reference    lesson text the question is about, or null
     * @param turns        the conversation, oldest first; starts and ends with a user turn
     */
    Answer answer(String instructions, String reference, List<Turn> turns);

    /** False for the local stand-in. */
    default boolean real() {
        return true;
    }

    record Turn(boolean fromUser, String text) {
    }

    record Answer(String text, long inputTokens, long outputTokens) {
    }
}
