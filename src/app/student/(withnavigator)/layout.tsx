import StudentNavigatorLayout from "@/components/student/StudentNavigatorLayout";
import { AuthProvider } from "@/contexts/AuthProvider";

export default function StudentLayout(props: any) {
  return (
    <AuthProvider userType={["STUDENT"]}>
      <StudentNavigatorLayout>
        <div className="student-page">{props.children}</div>
      </StudentNavigatorLayout>
    </AuthProvider>
  );
}
