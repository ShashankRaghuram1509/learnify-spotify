package com.learnify.course.service;

import com.learnify.common.client.CourseSummary;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.course.domain.Category;
import com.learnify.course.domain.CategoryRepository;
import com.learnify.course.domain.Course;
import com.learnify.course.domain.CourseRepository;
import com.learnify.course.domain.LessonRepository;
import com.learnify.course.web.CourseDtos.CourseCard;
import com.learnify.course.web.CourseDtos.CourseContent;
import com.learnify.course.web.CourseDtos.CourseDetail;
import com.learnify.course.web.CourseDtos.CourseRequest;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CourseService {

    private final CourseRepository courses;
    private final CategoryRepository categories;
    private final LessonRepository lessons;
    private final CourseAccess access;
    private final CourseViews views;
    private final MediaRefs media;
    private final TransactionTemplate tx;

    /**
     * @param premium null for every course, true for premium courses only, false for free courses only
     */
    public PageResponse<CourseCard> catalog(String query, UUID categoryId, Boolean premium, Pageable pageable) {
        String pattern = "%" + normalizeQuery(query) + "%";
        boolean anyPricing = premium == null;
        boolean premiumValue = Boolean.TRUE.equals(premium);
        Page<Course> page = categoryId == null
                ? courses.searchPublished(pattern, anyPricing, premiumValue, pageable)
                : courses.searchPublishedInCategory(pattern, categoryId, anyPricing, premiumValue, pageable);
        Map<UUID, CourseViews.Stats> stats = views.stats(page.getContent().stream().map(Course::getId).toList());
        return PageResponse.of(page, course -> views.card(course, stats.getOrDefault(course.getId(), CourseViews.Stats.EMPTY)));
    }

    /** Every course including unpublished ones, for the admin console. */
    public PageResponse<CourseCard> allCourses(String query, Pageable pageable) {
        Page<Course> page = courses.searchAll("%" + normalizeQuery(query) + "%", pageable);
        Map<UUID, CourseViews.Stats> stats = views.stats(page.getContent().stream().map(Course::getId).toList());
        return PageResponse.of(page, course -> views.card(course, stats.getOrDefault(course.getId(), CourseViews.Stats.EMPTY)));
    }

    /** Checks access with enrollment-service before opening a transaction, so no connection waits for that answer. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public CourseDetail detail(UUID courseId, Optional<AuthUser> user) {
        Course course = access.requireCourse(courseId);
        boolean visible = course.isPublished()
                || user.map(u -> access.canEdit(u, course) || access.isEnrolled(courseId)).orElse(false);
        if (!visible) {
            throw ApiException.notFound("Course not found");
        }
        return tx.execute(status -> views.detail(access.requireCourse(courseId)));
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public CourseContent content(AuthUser user, UUID courseId) {
        Course course = access.requireCourse(courseId);
        access.requireContentAccess(user, course);
        boolean editor = access.canEdit(user, course);
        return tx.execute(status -> views.content(access.requireCourse(courseId), editor));
    }

    public List<CourseCard> teaching(AuthUser user) {
        return views.cards(courses.findByTeacherIdOrderByCreatedAtDesc(user.id()));
    }

    public CourseSummary summary(UUID courseId) {
        Course course = access.requireCourse(courseId);
        return toSummary(course, lessonIds(List.of(courseId)).getOrDefault(courseId, List.of()));
    }

    public List<CourseSummary> summaries(Collection<UUID> courseIds) {
        if (courseIds.isEmpty()) {
            return List.of();
        }
        Map<UUID, List<UUID>> lessonIds = lessonIds(courseIds);
        return courses.findAllById(courseIds).stream()
                .map(course -> toSummary(course, lessonIds.getOrDefault(course.getId(), List.of())))
                .toList();
    }

    @Transactional
    public CourseDetail create(AuthUser user, CourseRequest request) {
        Course course = new Course(user.id(), user.displayName());
        apply(course, request);
        return views.detail(courses.save(course));
    }

    @Transactional
    public CourseDetail update(AuthUser user, UUID courseId, CourseRequest request) {
        Course course = access.requireEditable(user, courseId);
        apply(course, request);
        if (course.isOwnedBy(user.id())) {
            course.setTeacherName(user.displayName());
        }
        return views.detail(courses.saveAndFlush(course));
    }

    /**
     * Archives the course: it leaves the catalog, but students who enrolled keep access. Teachers can publish it again.
     */
    @Transactional
    public void archive(AuthUser user, UUID courseId) {
        access.requireEditable(user, courseId).setPublished(false);
    }

    private void apply(Course course, CourseRequest request) {
        course.setTitle(request.title().trim());
        course.setDescription(request.description());
        course.setThumbnailUrl(media.requirePublic(blankToNull(request.thumbnailUrl()), "thumbnailUrl"));
        course.setVideoUrl(media.requirePublic(blankToNull(request.videoUrl()), "videoUrl"));
        BigDecimal price = request.price().setScale(2, RoundingMode.HALF_UP);
        if (request.premium() && price.signum() == 0) {
            throw ApiException.badRequest("A premium course needs a price");
        }
        course.setPremium(request.premium());
        course.setPrice(request.premium() ? price : BigDecimal.ZERO.setScale(2));
        if (request.categoryIds() != null) {
            Set<Category> selected = new HashSet<>(categories.findAllById(request.categoryIds()));
            if (selected.size() != request.categoryIds().size()) {
                throw ApiException.badRequest("Unknown category");
            }
            course.setCategories(selected);
        }
        if (request.tags() != null) {
            course.setTags(new ArrayList<>(request.tags().stream().map(String::trim).distinct().toList()));
        }
        if (request.published() != null) {
            course.setPublished(request.published());
        }
    }

    private Map<UUID, List<UUID>> lessonIds(Collection<UUID> courseIds) {
        Map<UUID, List<UUID>> result = new LinkedHashMap<>();
        lessons.lessonIdsFor(courseIds).forEach(row ->
                result.computeIfAbsent(row.getCourseId(), id -> new ArrayList<>()).add(row.getLessonId()));
        return result;
    }

    private static CourseSummary toSummary(Course course, List<UUID> lessonIds) {
        return new CourseSummary(course.getId(), course.getTitle(), course.getTeacherId(), course.getTeacherName(),
                course.isPremium(), course.getPrice(), course.getThumbnailUrl(), lessonIds, course.isPublished());
    }

    private static String normalizeQuery(String query) {
        return query == null ? "" : query.trim().toLowerCase(Locale.ROOT).replace("%", "").replace("_", "");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
