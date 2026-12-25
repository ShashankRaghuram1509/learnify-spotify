import { type QueryKey, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

import { api, getOrNull } from './api';
import type {
  AdminReview,
  AppNotification,
  AssessmentPlatformStats,
  Assignment,
  AssistantConversation,
  AssistantConversationDetail,
  AssistantStatus,
  Category,
  Certificate,
  ChatContact,
  Company,
  ContactMessage,
  Conversation,
  CourseCard,
  CourseContent,
  CourseDetail,
  CourseFeedback,
  CoursePlatformStats,
  CourseStats,
  Enrollment,
  EnrollmentDetail,
  EnrollmentPlatformStats,
  ExternalJobs,
  Job,
  JobApplication,
  LiveSession,
  MessagePage,
  MyPerformance,
  NotificationPreferences,
  Page,
  Payment,
  PaymentStats,
  PaymentStatus,
  PlacementStats,
  Plan,
  RevenueSummary,
  Review,
  ReviewsPage,
  SavedJob,
  StudentAssignment,
  StudentPerformance,
  StudentProgress,
  Submission,
  SubmissionDetail,
  TeacherAssignment,
  TeachingRevenue,
  TeachingStudent,
  UnreadCounts,
  User,
  UserStats,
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
  stats: (what: string, days?: number) => ['admin', 'stats', what, days ?? 0] as const,
  adminReviews: (maxRating: number) => ['admin', 'reviews', maxRating] as const,
  contact: (openOnly: boolean) => ['admin', 'contact', openOnly] as const,
  myPerformance: ['performance', 'me'] as const,
  classPerformance: ['performance', 'teaching'] as const,
  teachingStudents: ['students', 'teaching'] as const,
  teachingRevenue: ['payments', 'teaching'] as const,
  feedback: ['feedback'] as const,
  unread: ['unread'] as const,
  notifications: ['notifications'] as const,
  notificationPreferences: ['notificationPreferences'] as const,
  contacts: ['chat', 'contacts'] as const,
  conversations: ['chat', 'conversations'] as const,
  conversation: (id: string) => ['chat', 'conversation', id] as const,
  messages: (id: string) => ['chat', 'messages', id] as const,
  sessions: (past: boolean) => ['sessions', past] as const,
  session: (id: string) => ['sessions', 'one', id] as const,
  assistantStatus: ['assistant', 'status'] as const,
  assistantConversations: ['assistant', 'conversations'] as const,
  assistantConversation: (id: string) => ['assistant', 'conversation', id] as const,
  companies: ['placements', 'companies'] as const,
  jobs: (q: string, type: string) => ['placements', 'jobs', q, type] as const,
  job: (id: string) => ['placements', 'job', id] as const,
  applications: (of: 'me' | 'teaching') => ['placements', 'applications', of] as const,
  application: (id: string) => ['placements', 'application', id] as const,
  externalJobs: (q: string, location: string) => ['placements', 'external', q, location] as const,
  savedJobs: ['placements', 'saved'] as const,
  adminPlacementStats: ['placements', 'admin', 'stats'] as const,
  adminCompanies: ['placements', 'admin', 'companies'] as const,
  adminJobs: (q: string) => ['placements', 'admin', 'jobs', q] as const,
  adminApplications: (status: string, jobId: string) => ['placements', 'admin', 'applications', status, jobId] as const,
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
  useInfiniteQuery({
    queryKey: keys.reviews(courseId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<ReviewsPage>(`/api/courses/${courseId}/reviews`, { page: pageParam, size: 10 }),
    getNextPageParam: (last) => nextPage(last.reviews),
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

/** Asks the payment provider again while the payment is open, for two minutes: banks can take a while to confirm. */
export const usePayment = (id: string) =>
  useQuery({
    queryKey: keys.payment(id),
    queryFn: () => api.post<Payment>(`/api/payments/${id}/refresh`),
    enabled: !!id,
    refetchInterval: (query) => (query.state.data?.status === 'created' && query.state.dataUpdateCount < 30 ? 4_000 : false),
  });

export const useTeachingRevenue = () =>
  useQuery({ queryKey: keys.teachingRevenue, queryFn: () => api.get<TeachingRevenue>('/api/payments/teaching/revenue') });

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

export const useUserStats = () =>
  useQuery({ queryKey: keys.stats('users'), queryFn: () => api.get<UserStats>('/api/admin/users/stats') });

export const usePaymentStats = (days: number) =>
  useQuery({ queryKey: keys.stats('payments', days), queryFn: () => api.get<PaymentStats>('/api/admin/payments/stats', { days }) });

export const useEnrollmentStats = (days: number) =>
  useQuery({
    queryKey: keys.stats('enrollments', days),
    queryFn: () => api.get<EnrollmentPlatformStats>('/api/enrollments/platform-stats', { days }),
  });

export const useCoursePlatformStats = () =>
  useQuery({ queryKey: keys.stats('courses'), queryFn: () => api.get<CoursePlatformStats>('/api/courses/platform-stats') });

export const useAssessmentStats = () =>
  useQuery({ queryKey: keys.stats('assessments'), queryFn: () => api.get<AssessmentPlatformStats>('/api/assignments/platform-stats') });

export const useAdminReviews = (maxRating: number) =>
  useInfiniteQuery({
    queryKey: keys.adminReviews(maxRating),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page<AdminReview>>('/api/courses/reviews', { maxRating, page: pageParam, size: 20 }),
    getNextPageParam: nextPage,
  });

export const useContactMessages = (openOnly: boolean) =>
  useInfiniteQuery({
    queryKey: keys.contact(openOnly),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page<ContactMessage>>('/api/admin/contact', { openOnly, page: pageParam, size: 20 }),
    getNextPageParam: nextPage,
  });

// ---------- Performance and feedback ----------

export const useMyPerformance = () =>
  useQuery({ queryKey: keys.myPerformance, queryFn: () => api.get<MyPerformance>('/api/assignments/me/performance') });

export const useClassPerformance = () =>
  useQuery({ queryKey: keys.classPerformance, queryFn: () => api.get<StudentPerformance[]>('/api/assignments/teaching/performance') });

export const useTeachingStudents = (enabled = true) =>
  useQuery({ queryKey: keys.teachingStudents, queryFn: () => api.get<TeachingStudent[]>('/api/enrollments/teaching/students'), enabled });

/** Advice from the admins: a teacher's own courses, or all of it for an admin. */
export const useFeedback = () =>
  useInfiniteQuery({
    queryKey: keys.feedback,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page<CourseFeedback>>('/api/courses/feedback', { page: pageParam, size: 20 }),
    getNextPageParam: nextPage,
  });

// ---------- Notifications, chat, live sessions ----------

/** Signals from the server refresh this at once; the interval covers the times without a live connection. */
export const useUnread = () =>
  useQuery({ queryKey: keys.unread, queryFn: () => api.get<UnreadCounts>('/api/notifications/unread'), refetchInterval: 60_000 });

export const useNotifications = () =>
  useInfiniteQuery({
    queryKey: keys.notifications,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page<AppNotification>>('/api/notifications', { page: pageParam, size: 25 }),
    getNextPageParam: nextPage,
  });

export const useNotificationPreferences = () =>
  useQuery({
    queryKey: keys.notificationPreferences,
    queryFn: () => api.get<NotificationPreferences>('/api/notifications/preferences'),
  });

export const useContacts = () => useQuery({ queryKey: keys.contacts, queryFn: () => api.get<ChatContact[]>('/api/chat/contacts') });

export const useConversations = () =>
  useQuery({ queryKey: keys.conversations, queryFn: () => api.get<Conversation[]>('/api/chat/conversations'), refetchInterval: 60_000 });

export const useConversation = (id: string) =>
  useQuery({ queryKey: keys.conversation(id), queryFn: () => api.get<Conversation>(`/api/chat/conversations/${id}`) });

export const useMessages = (id: string) =>
  useInfiniteQuery({
    queryKey: keys.messages(id),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.get<MessagePage>(`/api/chat/conversations/${id}/messages`, { before: pageParam }),
    getNextPageParam: (last) => (last.hasMore ? last.messages.at(-1)?.createdAt : undefined),
    refetchInterval: 30_000,
  });

export const useLiveSessions = (past: boolean) =>
  useQuery({ queryKey: keys.sessions(past), queryFn: () => api.get<LiveSession[]>('/api/live-sessions', { past }) });

export const useLiveSession = (id: string) =>
  useQuery({ queryKey: keys.session(id), queryFn: () => api.get<LiveSession>(`/api/live-sessions/${id}`), enabled: !!id });

// ---------- AI assistant ----------

export const useAssistantStatus = () =>
  useQuery({ queryKey: keys.assistantStatus, queryFn: () => api.get<AssistantStatus>('/api/ai/status') });

export const useAssistantConversations = (enabled = true) =>
  useInfiniteQuery({
    queryKey: keys.assistantConversations,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page<AssistantConversation>>('/api/ai/conversations', { page: pageParam, size: 20 }),
    getNextPageParam: nextPage,
    enabled,
  });

export const useAssistantConversation = (id: string) =>
  useQuery({
    queryKey: keys.assistantConversation(id),
    queryFn: () => api.get<AssistantConversationDetail>(`/api/ai/conversations/${id}`),
    enabled: !!id,
  });

// ---------- Placements ----------

export const usePartners = () => useQuery({ queryKey: keys.companies, queryFn: () => api.get<Company[]>('/api/placements/companies') });

export const useJobs = (q: string, type: string, enabled = true) =>
  useInfiniteQuery({
    queryKey: keys.jobs(q, type),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<Job>>('/api/placements/jobs', { q: q.trim() || undefined, type: type || undefined, page: pageParam, size: 20 }, { signal }),
    getNextPageParam: nextPage,
    enabled,
  });

export const useJob = (id: string) =>
  useQuery({ queryKey: keys.job(id), queryFn: () => api.get<Job>(`/api/placements/jobs/${id}`), enabled: !!id });

export const useApplications = (of: 'me' | 'teaching', enabled = true) =>
  useQuery({ queryKey: keys.applications(of), queryFn: () => api.get<JobApplication[]>(`/api/placements/applications/${of}`), enabled });

export const useApplication = (id: string) =>
  useQuery({ queryKey: keys.application(id), queryFn: () => api.get<JobApplication>(`/api/placements/applications/${id}`), enabled: !!id });

export const useExternalJobs = (q: string, location: string) =>
  useInfiniteQuery({
    queryKey: keys.externalJobs(q, location),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api.get<ExternalJobs>('/api/placements/external', { q, location: location || undefined, page: pageParam }),
    getNextPageParam: (last) => (last.jobs.length && last.page < 10 ? last.page + 1 : undefined),
    enabled: !!q,
  });

export const useSavedJobs = (enabled = true) =>
  useQuery({ queryKey: keys.savedJobs, queryFn: () => api.get<SavedJob[]>('/api/placements/saved'), enabled });

export const usePlacementStats = () =>
  useQuery({ queryKey: keys.adminPlacementStats, queryFn: () => api.get<PlacementStats>('/api/admin/placements/stats') });

export const useAdminCompanies = () =>
  useQuery({ queryKey: keys.adminCompanies, queryFn: () => api.get<Company[]>('/api/admin/placements/companies') });

export const useAdminJobs = (q: string) =>
  useInfiniteQuery({
    queryKey: keys.adminJobs(q),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page<Job>>('/api/admin/placements/jobs', { q: q.trim() || undefined, page: pageParam, size: 25 }),
    getNextPageParam: nextPage,
  });

export const useAdminApplications = (status: string, jobId: string) =>
  useInfiniteQuery({
    queryKey: keys.adminApplications(status, jobId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.get<Page<JobApplication>>('/api/admin/placements/applications', {
        status: status === 'all' ? undefined : status,
        jobId: jobId || undefined,
        page: pageParam,
        size: 25,
      }),
    getNextPageParam: nextPage,
  });

export type { QueryKey };
