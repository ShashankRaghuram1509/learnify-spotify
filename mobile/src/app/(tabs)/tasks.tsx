import { StudentTasks, TeacherTasks } from '@/features/tasks';
import { useAuth } from '@/lib/auth';

export default function TasksScreen() {
  const { role } = useAuth();
  return role === 'student' ? <StudentTasks /> : <TeacherTasks />;
}
