"use client";

import SubjectBreakdownItem from "@/components/student/progress/SubjectBreakdownItem";
import RecentActivityItem from "@/components/student/progress/RecentActivityItem";
import Achievements from "@/components/student/progress/Achievements";
import { useContext } from "react";
import usePortalData from "@/hooks/usePortalData";
import Retry from "@/components/shared/loading/Retry";
import type progressService from "@/services/progress/progressService";
import { AuthContext } from "@/contexts/AuthProvider";
import { UserStatus, UserType } from "@prisma/client";
import Unauthorized from "@/components/shared/loading/Unauthorized";

type Dashboard = Extract<Awaited<ReturnType<typeof progressService>>, { status: true }>["data"];

export default function Progress() {
  const { userType, status } = useContext(AuthContext);
  if (userType != UserType.STUDENT || status != UserStatus.ACTIVE) {
    return <Unauthorized />;
  }

  return <DashboardView />;
}

function DashboardView() {
  const { data: dbData, failed, retry } = usePortalData<Dashboard>("/api/progress");
  if (failed) return <Retry onRetry={retry}>We couldn’t load your progress.</Retry>;
  if (!dbData) return <p role="status">Loading progress…</p>;

  return (
    <div className="p-4 space-y-6">
      {/* Progress summary */}
      <div className="bg-gradient-to-r from-green-100 to-blue-100 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between shadow-lg border border-blue-200">
        <div className="flex-1 flex flex-col items-center md:items-start mb-4 md:mb-0">
          <div className="text-4xl mb-2">🏆</div>
          <div className="text-lg font-bold text-blue-800">Scored Completions</div>
          <div className="text-2xl text-green-700 font-extrabold">{dbData.totalCompleted}</div>
        </div>
        <div className="flex-1 flex flex-col items-center md:items-start mb-4 md:mb-0">
          <div className="text-4xl mb-2">📈</div>
          <div className="text-lg font-bold text-blue-800">Average Score</div>
          <div className="text-2xl text-purple-700 font-extrabold">{dbData.averageScore}%</div>
        </div>
        <div className="flex-1 flex flex-col items-center md:items-start">
          <div className="text-4xl mb-2">⭐</div>
          <div className="text-lg font-bold text-blue-800">Best Subject</div>
          <div className="text-2xl text-yellow-600 font-extrabold">{dbData.bestSubject}</div>
        </div>
      </div>

      {/* Subject break down */}
      <div className="bg-white rounded-2xl p-6 shadow-md border border-gray-200">
        <h2 className="text-xl font-bold text-blue-700 mb-4">Subject Breakdown</h2>
        <div className="space-y-4">
          {dbData.subjectStats.length === 0
            ? "Complete a scored activity to see your subjects."
            : dbData.subjectStats.map((item) => (
                <SubjectBreakdownItem itemData={item} key={item.subject} />
              ))}
        </div>
      </div>

      {/* Recent activities */}
      <div className="bg-yellow-50 rounded-2xl p-6 shadow-md border border-yellow-200">
        <h2 className="text-xl font-bold text-yellow-700 mb-4">Recent Activities</h2>
        <ul className="space-y-3">
          {dbData.recent.length === 0 ? (
            <li>No scored completions yet.</li>
          ) : (
            dbData.recent.map((item, idx) => <RecentActivityItem itemData={item} key={idx} />)
          )}
        </ul>
      </div>

      {/* Achievements */}
      <Achievements data={dbData.achievements} />
    </div>
  );
}
