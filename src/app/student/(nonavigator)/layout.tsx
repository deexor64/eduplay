import { AuthGuard } from "@/contexts/AuthProvider";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard userType={["STUDENT"]}>
      <div className="student-page">{children}</div>
    </AuthGuard>
  );
}
