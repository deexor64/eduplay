import { AuthGuard } from "@/contexts/AuthProvider";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AuthGuard userType={[]}>{children}</AuthGuard>;
}
