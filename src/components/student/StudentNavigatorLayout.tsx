import { LeftSidebar, RightSidebar } from "@/components/student/Sidebar";

export default function StudentNavigatorLayout(props: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      {/* Main Content */}
      <main className="flex-1 relative bg-transparent">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url(/images/student/student-navigator.jpg)" }}
        >
          {/* Left Side bar */}
          <LeftSidebar />

          {/* Right Side bar */}
          <RightSidebar />

          {/* Middle scrollable area */}
          <div className="fixed inset-x-0 top-16 bottom-16 md:inset-y-0 md:inset-x-28 overflow-y-auto">
            <div className="min-h-full backdrop-blur-sm p-3 lg:p-8 lg:pt-10">
              {/* Content will be added here */}
              {props.children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
