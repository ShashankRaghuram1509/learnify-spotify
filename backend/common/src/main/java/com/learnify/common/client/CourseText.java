package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;
import java.util.UUID;

/** The readable part of a course's content, for callers who may see it. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record CourseText(UUID courseId, String title, List<ModuleText> modules) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ModuleText(String title, List<LessonText> lessons) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record LessonText(UUID id, String title, String contentType, String contentText) {
    }
}
