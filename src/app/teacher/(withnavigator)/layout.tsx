import NavigatorLayout from "@/components/navigator/NavigatorLayout";
import { AuthProvider } from "@/contexts/AuthProvider";
import { Toaster } from "react-hot-toast";

export default function TeacherLayout(props: any) {
  return (
    <AuthProvider userType={["TEACHER"]}>
      <Toaster position="top-right" reverseOrder={false} /> {/* Notification provider */}
      <NavigatorLayout>
        <div className="teacher-route">{props.children}</div>
      </NavigatorLayout>
    </AuthProvider>
  );
}
