"use client";

import PrivateImage from "@/components/shared/PrivateImage";
import { useRouter } from "next/navigation";
import { accessToken } from "@/lib/supabaseBrowser";
import { AuthContext } from "@/contexts/AuthProvider";
import { useContext, useEffect, useState } from "react";
import { getNavigatorInfo } from "@/actions/navigator/getNavigatorInfo";

export default function Navbar() {
  const { userType, userID, role } = useContext(AuthContext);

  // User info shown on top
  const [navigatorInfo, setNavigatorInfo] = useState<{
    displayPicUrl: string;
    firstName: string;
    lastName: string;
    unreadCount?: number;
  }>({
    displayPicUrl: "/images/avatar.png",
    firstName: "",
    lastName: "",
    unreadCount: 0,
  });

  async function fetchNavigatorInfo() {
    const token = await accessToken();
    try {
      const info = await getNavigatorInfo(token);
      setNavigatorInfo(info);
    } catch (error) {
      console.log("Server error");
    }
  }

  useEffect(() => {
    if (role !== "DEMONSTRATOR") fetchNavigatorInfo();
  }, [userID]);

  // route back to dashboard
  const router = useRouter();
  function routeBackToDashboard() {
    if (role === "DEMONSTRATOR") return;
    router.push(`/${userType?.toLowerCase()}/`);
  }

  function goToProfile() {
    if (role === "DEMONSTRATOR") return;
    router.push(`/${userType?.toLowerCase()}/profile`);
  }

  return (
    <div
      className="w-full h-16 bg-gradient-to-br from-violet-500 to-fuchsia-700 flex justify-between items-center
      p-4 pr-6 pl-6 shadow-md sticky top-0 z-20 "
    >
      <div className="text-white font-bold cursor-pointer" onClick={routeBackToDashboard}>
        <span className="text-xl">EduPlay</span>
      </div>

      <div className="flex items-center space-x-4">
        <p className="text-white font-bold">
          {navigatorInfo.firstName} {navigatorInfo.lastName}
        </p>
        <div className="relative">
          <PrivateImage
            photo
            src={navigatorInfo.displayPicUrl}
            className="w-8 h-8 rounded-full cursor-pointer"
            alt="Profile"
            onClick={goToProfile}
          />
          {(navigatorInfo.unreadCount ?? 0) > 0 && (
            <span className="h-3 w-3 absolute top-6 -right-2 bg-emerald-300 text-white text-xs rounded-full text-center">
              {/*{navigatorInfo.unreadCount}*/}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
