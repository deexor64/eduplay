"use client";

import Title from "@/components/shared/headings/Title";
import ProfileSummary from "@/components/profile/ProfileSummary";
import PersonalInfoForm from "@/components/profile/PersonalInfoForm";
import Notifications from "@/components/profile/Notifications";
import PasswordChangeForm from "@/components/profile/PasswordChangeForm";
import { useContext, useEffect, useState } from "react";
import { updateTeacherInfo } from "@/actions/profile/updateTeacherInfo";
import { UserStatus, TeacherRole, NotificationType } from "@prisma/client";
import { accessToken } from "@/lib/supabaseBrowser";
import { AuthContext } from "@/contexts/AuthProvider";
import useFileStoreUploader from "@/hooks/useFileStoreUploader";
import generateHash from "@/lib/utils/generateHash";
import { browserAuth, changePassword } from "@/lib/supabaseBrowser";
import toast from "react-hot-toast";
import { markNotificationAsRead } from "@/actions/notification/markNotificationAsRead";

export default function Profile() {
  const { email } = useContext(AuthContext);

  // FileStore handler
  const fileStoreUploader = useFileStoreUploader("profile");

  // State for teacher data
  const [dbData, setDbData] = useState<{
    userID: string;
    firstName: string;
    lastName: string;
    email: string;
    displayPicUrl: string;
    status: UserStatus;
    teacher: {
      teacherID: string;
      indexNumber: string;
      role: TeacherRole;
    };
    notifications: Array<{
      notificationID: string;
      title: string;
      message: string;
      type: NotificationType;
      createdAt: Date;
      isRead?: boolean;
    }>;
  } | null>(null);

  // Fetch teacher data
  async function fetchTeacher() {
    const url = `/api/profile`;
    const token = await accessToken();
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const resData = await res.json();
    if (!resData.status) {
      return;
    }
    setDbData(resData.data);
  }

  async function handleMarkNotificationRead(notificationID: string) {
    const token = await accessToken();
    await markNotificationAsRead(notificationID, token);
    await fetchTeacher();
  }

  async function updateProfilePictureHandler(file: File) {
    const hash = await generateHash(file.name);
    try {
      const tId = toast.loading("Updating profile picture...");
      const urls = await fileStoreUploader(new Map<string, File>([[hash, file]]));
      const url = urls.get(hash);
      if (!url) throw new Error("Upload failed");
      const token = await accessToken();
      await updateTeacherInfo({ displayPicUrl: url }, token);
      fetchTeacher();
      toast.success("Profile picture updated successfully", { id: tId });
    } catch (e: any) {
      toast.error("Failed to update profile picture");
    }
  }

  async function updateTeacherInfoHandler(update: {
    firstName?: string;
    lastName?: string;
    email?: string;
  }) {
    try {
      const tId = toast.loading("Updating profile information...");
      const token = await accessToken();
      if (update.email && update.email !== email) await updateEmailHandler(update.email);
      await updateTeacherInfo({ firstName: update.firstName, lastName: update.lastName }, token);
      await fetchTeacher();
      toast.success("Profile information updated successfully", { id: tId });
    } catch (e: any) {
      toast.error("Failed to update profile information");
    }
  }

  async function updateEmailHandler(newEmail: string) {
    const { error } = await browserAuth().updateUser({ email: newEmail });
    if (error) throw new Error("Email change failed");
    toast.success("Check both inboxes to confirm the new address.");
  }

  async function updatePasswordHandler(
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters long!");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match!");
      return;
    }

    try {
      await changePassword(email!, currentPassword, newPassword);
      toast.success("Password updated successfully");
    } catch (e: any) {
      toast.error("Failed to update password. Please check your current password.");
      throw new Error("Password update failed");
    }
  }

  useEffect(() => {
    fetchTeacher();
  }, []);

  return (
    <>
      <div className="p-4 space-y-6">
        <Title title="Profile" />

        {/* Profile Summary and Notifications */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Profile Summary Section */}
            <div className="lg:w-2/5 border-r border-gray-200 pr-6">
              {dbData ? (
                <ProfileSummary
                  teacherInfo={dbData}
                  updateProfilePictureHandler={updateProfilePictureHandler}
                />
              ) : (
                <p>Loading..</p>
              )}
            </div>

            {/* Notifications Section */}
            <div className="lg:w-3/5">
              {dbData ? (
                dbData.notifications.length === 0 ? (
                  <p>No notifications</p>
                ) : (
                  <Notifications
                    notifications={dbData.notifications}
                    handleMarkNotificationRead={handleMarkNotificationRead}
                  />
                )
              ) : (
                <p>Loading</p>
              )}
            </div>
          </div>
        </div>

        {/* Personal Info and Password Change */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal Information Form */}
          <div className="bg-white rounded-lg shadow-md p-6">
            {dbData ? (
              <PersonalInfoForm
                data={dbData}
                emailVerified={dbData.email === email ? true : false}
                currentEmail={email}
                updateEmailHandler={updateEmailHandler}
                updateTeacherInfo={updateTeacherInfoHandler}
              />
            ) : (
              <p>Loading..</p>
            )}
          </div>

          {/* Password Change Form */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <PasswordChangeForm updatePasswordHandler={updatePasswordHandler} />
          </div>
        </div>
      </div>
    </>
  );
}
