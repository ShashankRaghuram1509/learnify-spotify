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
  /** A test the student has not started yet: its questions and form link are held back. */
  contentLocked: boolean;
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

export type PaymentStatus = 'created' | 'completed' | 'failed' | 'refunded';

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
  refundedAt: string | null;
  /** Paid although the buyer already owned it; the admin should refund it. */
  duplicate: boolean;
}

export interface RevenueSummary {
  totalRevenue: number;
  last30DaysRevenue: number;
  completedPayments: number;
  failedPayments: number;
  currency: string;
}

export interface TeachingRevenue {
  currency: string;
  total: number;
  last30Days: number;
  courses: { courseId: string; courseTitle: string | null; sales: number; revenue: number; last30Days: number }[];
}

export interface PaymentStats {
  currency: string;
  perDay: { day: string; plans: number; courses: number; payments: number }[];
  /** Best sellers of all time. */
  plans: { name: string | null; sales: number; revenue: number }[];
  courses: { name: string | null; sales: number; revenue: number }[];
}

export interface UserStats {
  users: number;
  students: number;
  teachers: number;
  admins: number;
  disabled: number;
  activePlans: Record<string, number>;
  signupsPerDay: { day: string; signups: number }[];
}

export interface EnrollmentPlatformStats {
  enrollments: number;
  students: number;
  completions: number;
  averageProgress: number;
  minutesWatched: number;
  perDay: { day: string; enrollments: number; completions: number }[];
  topCourses: { courseId: string; courseTitle: string | null; students: number; completed: number; averageProgress: number }[];
}

export interface CoursePlatformStats {
  courses: number;
  published: number;
  premium: number;
  teachers: number;
  lessons: number;
  reviews: number;
  averageRating: number;
}

export interface AssessmentPlatformStats {
  assignments: number;
  tests: number;
  submissions: number;
  waitingForGrade: number;
  averagePercent: number | null;
  blockedStudents: number;
}

// ---------- Performance ----------

export interface MyPerformance {
  submitted: number;
  graded: number;
  averagePercent: number | null;
  tests: number;
  grades: {
    assignmentId: string;
    title: string;
    type: AssignmentType;
    courseTitle: string | null;
    marks: number;
    totalMarks: number;
    gradedAt: string;
  }[];
}

export interface StudentPerformance {
  studentId: string;
  studentName: string | null;
  submitted: number;
  graded: number;
  averagePercent: number | null;
  testAttempts: number;
  testsFailedByProctoring: number;
  violations: number;
  blockedUntil: string | null;
}

export interface TeachingStudent {
  studentId: string;
  studentName: string | null;
  averageProgress: number;
  videoMinutesWatched: number;
  courses: {
    courseId: string;
    courseTitle: string | null;
    progress: number;
    testProgressBonus: number;
    combinedProgress: number;
    videoMinutesWatched: number;
    enrolledAt: string;
    completedAt: string | null;
  }[];
}

export interface AdminReview {
  id: string;
  courseId: string;
  courseTitle: string;
  teacherName: string | null;
  userName: string | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface CourseFeedback {
  id: string;
  courseId: string;
  courseTitle: string;
  reviewId: string | null;
  adminName: string | null;
  rating: number | null;
  feedbackText: string;
  improvementSuggestions: string | null;
  createdAt: string;
}

// ---------- Messages, notifications, live sessions ----------

export interface UnreadCounts {
  notifications: number;
  messages: number;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
}

export interface ChatContact {
  userId: string;
  name: string | null;
  courses: string[];
  conversationId: string | null;
}

export interface Conversation {
  id: string;
  otherUserId: string;
  otherName: string | null;
  lastMessage: string | null;
  lastMessageMine: boolean;
  lastMessageAt: string | null;
  unread: number;
  /** False when the student's plan has no instructor chat and the teacher has not written first. */
  canSend: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  mine: boolean;
  body: string;
  createdAt: string;
  clientId: string | null;
}

/** Newest first. */
export interface MessagePage {
  messages: ChatMessage[];
  hasMore: boolean;
}

export type LiveSessionStatus = 'requested' | 'scheduled' | 'completed' | 'cancelled';

export interface LiveSession {
  id: string;
  teacherId: string;
  teacherName: string | null;
  studentId: string;
  studentName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  topic: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  meetingUrl: string | null;
  status: LiveSessionStatus;
  cancelReason: string | null;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  handled: boolean;
  createdAt: string;
}

// ---------- AI assistant ----------

export interface AssistantStatus {
  available: boolean;
  /** False when the server gives canned test answers. */
  real: boolean;
  /** Whether this user's plan includes the assistant. */
  included: boolean;
  dailyLimit: number;
  usedToday: number;
}

export interface AssistantConversation {
  id: string;
  title: string;
  courseId: string | null;
  lessonId: string | null;
  lessonTitle: string | null;
  updatedAt: string;
}

export interface AssistantMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AssistantConversationDetail {
  conversation: AssistantConversation;
  messages: AssistantMessage[];
}

export interface AssistantReply {
  conversation: AssistantConversation;
  question: AssistantMessage;
  answer: AssistantMessage;
}

// ---------- Placements ----------

export type EmploymentType = 'full_time' | 'part_time' | 'internship' | 'contract';
export type ExperienceLevel = 'entry' | 'mid' | 'senior';
export type ApplicationStatus = 'pending' | 'shortlisted' | 'selected' | 'rejected' | 'withdrawn';
export type Verdict = 'highly_recommended' | 'recommended' | 'not_recommended';

export interface Company {
  id: string;
  name: string;
  description: string | null;
  industry: string | null;
  location: string | null;
  website: string | null;
  logoUrl: string | null;
  contactEmail: string | null;
  /** The day the partnership agreement was signed; null for a company without one. */
  mouSignedOn: string | null;
  openJobs: number;
  createdAt: string;
}

export interface Job {
  id: string;
  companyId: string;
  companyName: string;
  companyLogoUrl: string | null;
  title: string;
  description: string | null;
  location: string | null;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  skills: string[];
  applyBy: string | null;
  status: 'active' | 'closed';
  open: boolean;
  createdAt: string;
  applications: number | null;
  myApplicationId: string | null;
  myStatus: ApplicationStatus | null;
}

export interface Recommendation {
  id: string;
  teacherId: string;
  teacherName: string | null;
  rating: number;
  technicalSkills: string | null;
  softSkills: string | null;
  strengths: string | null;
  improvements: string | null;
  verdict: Verdict;
  updatedAt: string;
}

export interface JobApplication {
  id: string;
  studentId: string;
  studentName: string | null;
  studentEmail: string | null;
  jobId: string;
  jobTitle: string;
  companyName: string;
  companyLogoUrl: string | null;
  status: ApplicationStatus;
  coverLetter: string | null;
  hasResumeFile: boolean;
  resumeLink: string | null;
  response: string | null;
  appliedAt: string;
  decidedAt: string | null;
  letterAvailable: boolean;
  recommendations: Recommendation[];
}

export interface ExternalJob {
  source: 'adzuna' | 'jsearch';
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  description: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  employmentType: string | null;
  postedAt: string | null;
  url: string;
}

export interface ExternalJobs {
  configured: boolean;
  page: number;
  jobs: ExternalJob[];
}

export interface SavedJob {
  id: string;
  source: 'adzuna' | 'jsearch';
  externalId: string;
  title: string;
  company: string | null;
  location: string | null;
  url: string;
  savedAt: string;
}

export interface PlacementStats {
  companies: number;
  partners: number;
  openJobs: number;
  applications: number;
  pending: number;
  shortlisted: number;
  selected: number;
  rejected: number;
}
