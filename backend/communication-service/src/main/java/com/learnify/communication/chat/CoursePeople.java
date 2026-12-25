package com.learnify.communication.chat;

import com.learnify.common.client.CourseClient;
import com.learnify.common.client.CourseSummary;
import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.client.EnrollmentSummary;
import com.learnify.common.client.TeachingStudent;
import com.learnify.common.security.AuthUser;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Finds who shares a course with the caller: a teacher's students and a student's teachers. */
@Component
@RequiredArgsConstructor
public class CoursePeople {

    private final EnrollmentClient enrollmentClient;
    private final CourseClient courseClient;

    /** @param student true when this person studies with the caller, false when they teach the caller */
    public record Person(UUID userId, String name, boolean student, List<String> courses) {
    }

    public List<Person> contactsOf(AuthUser user) {
        Map<UUID, Person> people = new LinkedHashMap<>();
        if (user.isTeacher()) {
            for (TeachingStudent s : enrollmentClient.teachingStudents()) {
                people.put(s.studentId(), new Person(s.studentId(), s.studentName() == null ? "Student" : s.studentName(), true,
                        s.courses().stream().map(TeachingStudent.Course::courseTitle).toList()));
            }
        }
        List<UUID> courseIds = enrollmentClient.myEnrollments().stream().map(EnrollmentSummary::courseId).toList();
        Map<UUID, List<CourseSummary>> byTeacher = new LinkedHashMap<>();
        for (int i = 0; i < courseIds.size(); i += 100) {
            courseClient.findSummaries(courseIds.subList(i, Math.min(i + 100, courseIds.size())))
                    .forEach(c -> byTeacher.computeIfAbsent(c.teacherId(), id -> new ArrayList<>()).add(c));
        }
        byTeacher.forEach((teacherId, courses) -> {
            if (!teacherId.equals(user.id())) {
                String name = courses.get(0).teacherName();
                people.putIfAbsent(teacherId, new Person(teacherId, name == null ? "Instructor" : name, false,
                        courses.stream().map(CourseSummary::title).toList()));
            }
        });
        return people.values().stream().sorted(Comparator.comparing(Person::name, String.CASE_INSENSITIVE_ORDER)).toList();
    }
}
