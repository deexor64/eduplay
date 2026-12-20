import NavigatorLayout from "@/components/navigator/NavigatorLayout";
import { AuthGuard } from "@/contexts/AuthProvider";
import { Toaster } from "react-hot-toast";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard userType={["TEACHER"]}>
      <Toaster position="top-right" reverseOrder={false} /> {/* Notification provider */}
      <NavigatorLayout>
        <div className="teacher-route">{children}</div>
      </NavigatorLayout>
    </AuthGuard>
  );
}
