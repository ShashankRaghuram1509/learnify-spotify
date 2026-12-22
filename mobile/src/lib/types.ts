/** Shapes returned by the Learnify API gateway. Dates are ISO-8601 strings, money is a decimal number. */

export type Role = 'student' | 'teacher' | 'admin';

export interface Subscription {
  tier: string | null;
  expiresAt: string | null;
  active: boolean;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  roles: Role[];
  phone: string | null;
  avatarUrl: string | null;
  college: string | null;
  address: string | null;
  experienceLevel: string | null;
  interests: string[];
  linkedinUrl: string | null;
  resumeUrl: string | null;
  resumeText: string | null;
  subscription: Subscription;
  enabled: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
}

export interface CourseCard {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  premium: boolean;
  price: number;
  teacherId: string;
  teacherName: string | null;
  categories: Category[];
  tags: string[];
  averageRating: number | null;
  reviewCount: number;
  lessonCount: number;
  totalMinutes: number;
  published: boolean;
  createdAt: string;
}

export type LessonType = 'video' | 'text' | 'pdf' | 'link';

export interface LessonOutline {
  id: string;
  title: string;
  contentType: LessonType;
  durationMinutes: number | null;
  position: number;
}

export interface ModuleOutline {
  id: string;
  title: string;
  position: number;
  lessons: LessonOutline[];
}

export interface CourseDetail extends CourseCard {
  videoUrl: string | null;
  updatedAt: string;
  modules: ModuleOutline[];
}

export interface LessonContent extends LessonOutline {
  /** Playable link; private files arrive as short-lived presigned URLs. */
  contentUrl: string | null;
  contentText: string | null;
  /** The stored value (URL or storage key), sent only to the course's teacher or an admin. */
  contentRef: string | null;
}

export interface ModuleContent {
  id: string;
  title: string;
  position: number;
  lessons: LessonContent[];
}

export interface CourseResource {
  id: string;
  title: string;
  description: string | null;
  resourceType: string;
  url: string | null;
  position: number;
}

export interface CourseContent {
  courseId: string;
  title: string;
  teacherId: string;
  modules: ModuleContent[];
  resources: CourseResource[];
}

export interface Review {
  id: string;
  userId: string;
  userName: string | null;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewsPage {
  averageRating: number | null;
  reviewCount: number;
  reviews: Page<Review>;
}

export interface CourseInput {
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  premium: boolean;
  price: number;
  categoryIds: string[];
  tags: string[];
  published: boolean;
}

export interface LessonInput {
  title: string;
  contentType: LessonType;
  contentUrl: string | null;
  contentText: string | null;
  durationMinutes: number | null;
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  courseTitle: string | null;
  teacherName: string | null;
  progress: number;
  testProgressBonus: number;
  combinedProgress: number;
  source: 'free' | 'subscription' | 'purchase';
  enrolledAt: string;
  completedAt: string | null;
  certificateId: string | null;
  certificateNumber: string | null;
}

export interface EnrollmentDetail {
  enrollment: Enrollment;
  completedLessonIds: string[];
  videoMinutesWatched: number;
}

export interface StudentProgress {
  enrollmentId: string;
  studentId: string;
  studentName: string | null;
  progress: number;
  testProgressBonus: number;
  combinedProgress: number;
  videoMinutesWatched: number;
  source: string;
  enrolledAt: string;
  completedAt: string | null;
}

export interface CourseStats {
  courseId: string;
  students: number;
  completed: number;
  averageProgress: number;
}

export interface Certificate {
  id: string;
  certificateNumber: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  teacherName: string | null;
  issuedAt: string;
}

export interface CertificateVerification {
  valid: boolean;
  certificateNumber: string;
  studentName: string;
  courseTitle: string;
  issuedAt: string;
}

export type AssignmentType = 'assignment' | 'test';

export interface Assignment {
  id: string;
  courseId: string;
  courseTitle: string | null;
  teacherId: string;
  title: string;
  description: string | null;
  type: AssignmentType;
  dueDate: string | null;
  totalMarks: number;
  durationMinutes: number | null;
  attachmentLink: string | null;
  hasAttachmentFile: boolean;
  allowLateSubmission: boolean;
  proctoringEnabled: boolean;
  maxAttempts: number | null;
  published: boolean;
  createdAt: string;
}

export interface AssignmentInput {
  courseId: string;
  title: string;
  description: string | null;
  type: AssignmentType;
  dueDate: string | null;
  totalMarks: number;
  durationMinutes: number | null;
  attachmentUrl: string | null;
  allowLateSubmission: boolean;
  proctoringEnabled: boolean;
  maxAttempts: number | null;
  published: boolean;
}

export type SubmissionStatus = 'in_progress' | 'submitted' | 'graded';

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string | null;
  attemptNumber: number;
  status: SubmissionStatus;
  content: string | null;
  hasFile: boolean;
  linkUrl: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  deadlineAt: string | null;
  late: boolean;
  violationCount: number;
  marksObtained: number | null;
  totalMarks: number;
  feedback: string | null;
  gradedAt: string | null;
}

export interface StudentAssignment {
  assignment: Assignment;
  latestSubmission: Submission | null;
  attemptsUsed: number;
  blockedUntil: string | null;
}

export interface TeacherAssignment {
  assignment: Assignment;
  submissions: number;
  pendingGrading: number;
}

export type ProctoringEventType =
  | 'tab_switch'
  | 'window_blur'
  | 'copy'
  | 'paste'
  | 'fullscreen_exit'
  | 'app_background'
  | 'screenshot';

export interface ProctoringResult {
  violationCount: number;
  failThreshold: number;
}

export interface SubmissionDetail {
  submission: Submission;
  assignment: Assignment;
  events: { eventType: ProctoringEventType; details: string | null; occurredAt: string }[];
}

export interface SubmitInput {
  content?: string | null;
  fileKey?: string | null;
  linkUrl?: string | null;
}

export interface PresignedUpload {
  uploadUrl: string;
  method: string;
  key: string;
  fileUrl: string | null;
  headers: Record<string, string> | null;
  expiresAt: string;
}

export interface Plan {
  name: string;
  price: number;
  currency: string;
  features: string[];
  popular: boolean;
}

export interface Order {
  paymentId: string;
  description: string;
  amount: number;
  currency: string;
  provider: string;
  providerOrderId: string | null;
  keyId: string | null;
  checkoutUrl: string;
  status: string;
}

export type PaymentStatus = 'created' | 'completed' | 'failed';

export interface Payment {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string | null;
  courseId: string | null;
  courseTitle: string | null;
  planName: string | null;
  description: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  providerPaymentId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface RevenueSummary {
  totalRevenue: number;
  last30DaysRevenue: number;
  completedPayments: number;
  failedPayments: number;
  currency: string;
}
