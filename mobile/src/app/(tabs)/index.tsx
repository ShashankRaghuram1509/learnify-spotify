import { AdminHome, StudentHome, TeacherHome } from '@/features/home';
import { useAuth } from '@/lib/auth';

export default function HomeScreen() {
  const { role } = useAuth();
  if (role === 'admin') return <AdminHome />;
  if (role === 'teacher') return <TeacherHome />;
  return <StudentHome />;
}
