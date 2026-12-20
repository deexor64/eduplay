import StudentNavigatorLayout from "@/components/student/StudentNavigatorLayout";
import { AuthGuard } from "@/contexts/AuthProvider";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard userType={["STUDENT"]}>
      <StudentNavigatorLayout>
        <div className="student-page">{children}</div>
      </StudentNavigatorLayout>
    </AuthGuard>
  );
}
