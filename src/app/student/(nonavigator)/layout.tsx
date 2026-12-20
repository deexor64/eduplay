import { AuthProvider } from "@/contexts/AuthProvider";

export default function StudentLayout(props: any) {
  return (
    <AuthProvider userType={["STUDENT"]}>
      <div className="student-page">{props.children}</div>
    </AuthProvider>
  );
}
