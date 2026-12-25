package com.learnify.ai.model;

import java.util.List;

/** Stands in for the model on a developer's machine: no key, no cost, and an answer that says so. */
class SimulatedModel implements AssistantModel {

    @Override
    public Answer answer(String instructions, String reference, List<Turn> turns) {
        String question = turns.get(turns.size() - 1).text();
        String text = "**Test mode.** No AI model is connected, so this is not a real answer.\n\nYou asked: \""
                + (question.length() > 200 ? question.substring(0, 200) + "…" : question) + "\"\n\n"
                + (reference == null ? "This question is not about a lesson."
                        : "I received " + reference.length() + " characters of lesson text to answer from.");
        return new Answer(text, 0, 0);
    }

    @Override
    public boolean real() {
        return false;
    }
}
