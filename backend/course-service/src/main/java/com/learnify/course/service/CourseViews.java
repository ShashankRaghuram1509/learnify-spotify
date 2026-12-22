package com.learnify.course.service;

import com.learnify.course.domain.Category;
import com.learnify.course.domain.Course;
import com.learnify.course.domain.CourseModule;
import com.learnify.course.domain.CourseResource;
import com.learnify.course.domain.CourseResourceRepository;
import com.learnify.course.domain.Lesson;
import com.learnify.course.domain.LessonRepository;
import com.learnify.course.domain.ReviewRepository;
import com.learnify.course.web.CourseDtos.CategoryResponse;
import com.learnify.course.web.CourseDtos.CourseCard;
import com.learnify.course.web.CourseDtos.CourseContent;
import com.learnify.course.web.CourseDtos.CourseDetail;
import com.learnify.course.web.CourseDtos.LessonContent;
import com.learnify.course.web.CourseDtos.LessonOutline;
import com.learnify.course.web.CourseDtos.ModuleContent;
import com.learnify.course.web.CourseDtos.ModuleOutline;
import com.learnify.course.web.CourseDtos.ResourceResponse;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Builds API views of courses. Lesson counts and ratings are loaded for a whole page in two queries.
 */
@Component
@RequiredArgsConstructor
public class CourseViews {

    private static final Comparator<CourseModule> MODULE_ORDER = Comparator.comparingInt(CourseModule::getPosition);
    private static final Comparator<Lesson> LESSON_ORDER = Comparator.comparingInt(Lesson::getPosition);

    private final LessonRepository lessons;
    private final ReviewRepository reviews;
    private final CourseResourceRepository resources;
    private final MediaRefs media;

    public record Stats(int lessonCount, int totalMinutes, Double averageRating, long reviewCount) {
        static final Stats EMPTY = new Stats(0, 0, null, 0);
    }

    public Map<UUID, Stats> stats(Collection<UUID> courseIds) {
        Map<UUID, Stats> result = new HashMap<>();
        if (courseIds.isEmpty()) {
            return result;
        }
        lessons.statsFor(courseIds).forEach(s -> result.put(s.getCourseId(),
                new Stats((int) s.getLessons(), (int) s.getMinutes(), null, 0)));
        reviews.statsFor(courseIds).forEach(r -> {
            Stats base = result.getOrDefault(r.getCourseId(), Stats.EMPTY);
            Double average = r.getAverage() == null ? null : Math.round(r.getAverage() * 10) / 10.0;
            result.put(r.getCourseId(), new Stats(base.lessonCount(), base.totalMinutes(), average, r.getCount()));
        });
        return result;
    }

    public List<CourseCard> cards(List<Course> courses) {
        Map<UUID, Stats> stats = stats(courses.stream().map(Course::getId).toList());
        return courses.stream().map(course -> card(course, stats.getOrDefault(course.getId(), Stats.EMPTY))).toList();
    }

    public CourseCard card(Course course, Stats stats) {
        return new CourseCard(course.getId(), course.getTitle(), course.getDescription(), course.getThumbnailUrl(),
                course.isPremium(), course.getPrice(), course.getTeacherId(), course.getTeacherName(), categories(course),
                List.copyOf(course.getTags()), stats.averageRating(), stats.reviewCount(), stats.lessonCount(),
                stats.totalMinutes(), course.isPublished(), course.getCreatedAt());
    }

    public CourseDetail detail(Course course) {
        Stats stats = stats(List.of(course.getId())).getOrDefault(course.getId(), Stats.EMPTY);
        List<ModuleOutline> modules = course.getModules().stream().sorted(MODULE_ORDER)
                .map(module -> new ModuleOutline(module.getId(), module.getTitle(), module.getPosition(),
                        module.getLessons().stream().sorted(LESSON_ORDER)
                                .map(l -> new LessonOutline(l.getId(), l.getTitle(), l.getContentType(), l.getDurationMinutes(), l.getPosition()))
                                .toList()))
                .toList();
        return new CourseDetail(course.getId(), course.getTitle(), course.getDescription(), course.getThumbnailUrl(),
                course.getVideoUrl(), course.isPremium(), course.getPrice(), course.getTeacherId(), course.getTeacherName(),
                categories(course), List.copyOf(course.getTags()), stats.averageRating(), stats.reviewCount(),
                stats.lessonCount(), stats.totalMinutes(), course.isPublished(), course.getCreatedAt(), course.getUpdatedAt(),
                modules);
    }

    /**
     * Lessons with playable links (private files become short-lived presigned URLs). Editors also get
     * contentRef, the stored value, so saving a lesson keeps the file instead of an expiring link.
     */
    public CourseContent content(Course course, boolean editor) {
        List<ModuleContent> modules = course.getModules().stream().sorted(MODULE_ORDER)
                .map(module -> new ModuleContent(module.getId(), module.getTitle(), module.getPosition(),
                        module.getLessons().stream().sorted(LESSON_ORDER)
                                .map(l -> new LessonContent(l.getId(), l.getTitle(), l.getContentType(), media.resolve(l.getContentUrl()),
                                        l.getContentText(), l.getDurationMinutes(), l.getPosition(),
                                        editor ? l.getContentUrl() : null))
                                .toList()))
                .toList();
        List<ResourceResponse> resourceViews = resources.findByCourseIdOrderByPositionAscCreatedAtAsc(course.getId()).stream()
                .map(this::resource)
                .toList();
        return new CourseContent(course.getId(), course.getTitle(), course.getTeacherId(), modules, resourceViews);
    }

    private ResourceResponse resource(CourseResource resource) {
        String url = resource.getUrl() != null ? resource.getUrl() : media.resolve(resource.getFileKey());
        return new ResourceResponse(resource.getId(), resource.getTitle(), resource.getDescription(),
                resource.getResourceType(), url, resource.getPosition());
    }

    private static List<CategoryResponse> categories(Course course) {
        return course.getCategories().stream()
                .sorted(Comparator.comparing(Category::getName))
                .map(c -> new CategoryResponse(c.getId(), c.getName(), c.getDescription()))
                .toList();
    }
}
