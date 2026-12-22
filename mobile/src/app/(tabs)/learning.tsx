import { AdminCourses, StudentLearning, TeacherCourses } from '@/features/learning';
import { useAuth } from '@/lib/auth';

export default function LearningScreen() {
  const { role } = useAuth();
  if (role === 'admin') return <AdminCourses />;
  if (role === 'teacher') return <TeacherCourses />;
  return <StudentLearning />;
}
