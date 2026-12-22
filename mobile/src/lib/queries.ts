import { type QueryKey, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

import { api, getOrNull } from './api';
import type {
  Assignment,
  Category,
  Certificate,
  CourseCard,
  CourseContent,
  CourseDetail,
  CourseStats,
  Enrollment,
  EnrollmentDetail,
  Page,
  Payment,
  PaymentStatus,
  Plan,
  RevenueSummary,
  Review,
  ReviewsPage,
  StudentAssignment,
  StudentProgress,
  Submission,
  SubmissionDetail,
  TeacherAssignment,
  User,
} from './types';

export const keys = {
  me: ['me'] as const,
  categories: ['categories'] as const,
  catalog: (filters: CatalogFilters) => ['catalog', filters] as const,
  course: (id: string) => ['course', id] as const,
  content: (id: string) => ['content', id] as const,
  enrollment: (courseId: string) => ['enrollment', courseId] as const,
  enrollments: ['enrollments'] as const,
  purchase: (courseId: string) => ['purchase', courseId] as const,
  reviews: (courseId: string) => ['reviews', courseId] as const,
  myReview: (courseId: string) => ['myReview', courseId] as const,
  myAssignments: ['assignments', 'me'] as const,
  assignment: (id: string) => ['assignment', id] as const,
  courseAssignments: (courseId: string) => ['assignments', 'course', courseId] as const,
  mySubmissions: (assignmentId: string) => ['submissions', 'mine', assignmentId] as const,
  certificates: ['certificates'] as const,
  plans: ['plans'] as const,
  myPayments: ['payments', 'me'] as const,
  payment: (id: string) => ['payment', id] as const,
  teaching: ['teaching'] as const,
  courseStats: (ids: string[]) => ['courseStats', ids] as const,
  students: (courseId: string) => ['students', courseId] as const,
  teachingAssignments: ['assignments', 'teaching'] as const,
  submissions: (assignmentId: string) => ['submissions', 'assignment', assignmentId] as const,
  submission: (id: string) => ['submission', id] as const,
  adminUsers: (q: string, role: string) => ['admin', 'users', q, role] as const,
  adminPayments: (status: string) => ['admin', 'payments', status] as const,
  adminSummary: ['admin', 'summary'] as const,
  allCourses: (q: string) => ['admin', 'courses', q] as const,
};

export interface CatalogFilters {
  q: string;
  categoryId: string | null;
  pricing: 'all' | 'free' | 'premium';
}

const nextPage = <T,>(last: Page<T>) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined);

/** Refetches when a screen comes back into view (not on its first appearance). */
export function useRefreshOnFocus(refetch: () => unknown) {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      refetch();
    }, [refetch]),
  );
}

export function flatten<T>(pages: Page<T>[] | undefined): T[] {
  return pages?.flatMap((page) => page.content) ?? [];
}

// ---------- Catalog ----------

export const useCategories = () =>
  useQuery({ queryKey: keys.categories, queryFn: () => api.get<Category[]>('/api/categories'), staleTime: 10 * 60_000 });

export const useCatalog = (filters: CatalogFilters) =>
  useInfiniteQuery({
    queryKey: keys.catalog(filters),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<CourseCard>>(
        '/api/courses',
        {
          q: filters.q.trim() || undefined,
          categoryId: filters.categoryId,
          pricing: filters.pricing === 'all' ? undefined : filters.pricing,
          page: pageParam,
          size: 20,
        },
        { signal },
      ),
    getNextPageParam: nextPage,
  });

export const useCourse = (id: string) =>
  useQuery({ queryKey: keys.course(id), queryFn: () => api.get<CourseDetail>(`/api/courses/${id}`), enabled: !!id });

export const useCourseContent = (id: string, enabled = true) =>
  useQuery({
    queryKey: keys.content(id),
    queryFn: () => api.get<CourseContent>(`/api/courses/${id}/content`),
    enabled: !!id && enabled,
  });

export const useReviews = (courseId: string) =>
  useQuery({
    queryKey: keys.reviews(courseId),
    queryFn: () => api.get<ReviewsPage>(`/api/courses/${courseId}/reviews`, { size: 10 }),
  });

export const useMyReview = (courseId: string, enabled: boolean) =>
  useQuery({
    queryKey: keys.myReview(courseId),
    queryFn: () => getOrNull<Review>(`/api/courses/${courseId}/reviews/me`),
    enabled,
  });

// ---------- Learning ----------

export const useEnrollment = (courseId: string, enabled = true) =>
  useQuery({
    queryKey: keys.enrollment(courseId),
    queryFn: () => getOrNull<EnrollmentDetail>(`/api/enrollments/me/courses/${courseId}`),
    enabled: !!courseId && enabled,
  });

export const useMyEnrollments = (enabled = true) =>
  useQuery({ queryKey: keys.enrollments, queryFn: () => api.get<Enrollment[]>('/api/enrollments/me'), enabled });

export const usePurchase = (courseId: string, enabled: boolean) =>
  useQuery({
    queryKey: keys.purchase(courseId),
    queryFn: () => api.get<{ purchased: boolean }>(`/api/payments/me/courses/${courseId}`),
    enabled,
  });

export const useCertificates = () =>
  useQuery({ queryKey: keys.certificates, queryFn: () => api.get<Certificate[]>('/api/certificates/me') });

// ---------- Assessments ----------

export const useMyAssignments = (enabled = true) =>
  useQuery({
    queryKey: keys.myAssignments,
    queryFn: () => api.get<StudentAssignment[]>('/api/assignments/me'),
    enabled,
  });

export const useAssignment = (id: string) =>
  useQuery({ queryKey: keys.assignment(id), queryFn: () => api.get<Assignment>(`/api/assignments/${id}`), enabled: !!id });

export const useCourseAssignments = (courseId: string, enabled = true) =>
  useQuery({
    queryKey: keys.courseAssignments(courseId),
    queryFn: () => api.get<Assignment[]>('/api/assignments', { courseId }),
    enabled,
  });

export const useMySubmissions = (assignmentId: string) =>
  useQuery({
    queryKey: keys.mySubmissions(assignmentId),
    queryFn: () => api.get<Submission[]>(`/api/assignments/${assignmentId}/submissions/me`),
  });

export const useTeachingAssignments = (enabled = true) =>
  useQuery({
    queryKey: keys.teachingAssignments,
    queryFn: () => api.get<TeacherAssignment[]>('/api/assignments/teaching'),
    enabled,
  });

export const useSubmissions = (assignmentId: string) =>
  useQuery({
    queryKey: keys.submissions(assignmentId),
    queryFn: () => api.get<Submission[]>(`/api/assignments/${assignmentId}/submissions`),
  });

export const useSubmission = (id: string) =>
  useQuery({ queryKey: keys.submission(id), queryFn: () => api.get<SubmissionDetail>(`/api/submissions/${id}`) });

// ---------- Teaching ----------

export const useTeaching = (enabled = true) =>
  useQuery({ queryKey: keys.teaching, queryFn: () => api.get<CourseCard[]>('/api/courses/teaching'), enabled });

export const useCourseStats = (ids: string[]) =>
  useQuery({
    queryKey: keys.courseStats(ids),
    queryFn: () => api.get<CourseStats[]>('/api/enrollments/stats', { courseIds: ids }),
    enabled: ids.length > 0,
  });

export const useStudents = (courseId: string) =>
  useQuery({
    queryKey: keys.students(courseId),
    queryFn: () => api.get<StudentProgress[]>(`/api/enrollments/courses/${courseId}/students`),
  });

// ---------- Payments ----------

export const usePlans = () =>
  useQuery({ queryKey: keys.plans, queryFn: () => api.get<Plan[]>('/api/payments/plans', undefined, { auth: false }) });

export const useMyPayments = () =>
  useQuery({ queryKey: keys.myPayments, queryFn: () => api.get<Payment[]>('/api/payments/me') });

export const usePayment = (id: string) =>
  useQuery({ queryKey: keys.payment(id), queryFn: () => api.get<Payment>(`/api/payments/${id}`), enabled: !!id });

// ---------- Admin ----------

export const useAdminUsers = (q: string, role: string) =>
  useInfiniteQuery({
    queryKey: keys.adminUsers(q, role),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<User>>(
        '/api/admin/users',
        { q: q.trim() || undefined, role: role === 'all' ? undefined : role, page: pageParam, size: 25 },
        { signal },
      ),
    getNextPageParam: nextPage,
  });

export const useAdminPayments = (status: PaymentStatus | 'all') =>
  useInfiniteQuery({
    queryKey: keys.adminPayments(status),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.get<Page<Payment>>('/api/admin/payments', {
        status: status === 'all' ? undefined : status,
        page: pageParam,
        size: 25,
      }),
    getNextPageParam: nextPage,
  });

export const useAdminSummary = (enabled = true) =>
  useQuery({
    queryKey: keys.adminSummary,
    queryFn: () => api.get<RevenueSummary>('/api/admin/payments/summary'),
    enabled,
  });

export const useAllCourses = (q: string) =>
  useInfiniteQuery({
    queryKey: keys.allCourses(q),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.get<Page<CourseCard>>('/api/courses/all', { q: q.trim() || undefined, page: pageParam, size: 25 }),
    getNextPageParam: nextPage,
  });

export type { QueryKey };
