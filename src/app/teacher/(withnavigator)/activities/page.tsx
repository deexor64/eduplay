"use client";

import Title from "@/components/shared/headings/Title";
import ActivityLibrary from "@/components/activity/ActivityLibrary";
import ViewActivityItem from "@/components/activity/ViewActivityItem";
import { useContext, type ComponentProps } from "react";
import toast from "react-hot-toast";
import { type ActivityStatus, UserStatus } from "@prisma/client";
import { updateActivityStatus } from "@/actions/activity/updateActivityStatus";
import { accessToken } from "@/lib/supabaseBrowser";
import { AuthContext } from "@/contexts/AuthProvider";
import Unauthorized from "@/components/shared/loading/Unauthorized";

type Activity = ComponentProps<typeof ViewActivityItem>["itemData"];

export default function Activities() {
  const { role, status } = useContext(AuthContext);
  if (status !== UserStatus.ACTIVE) return <Unauthorized />;

  function changeStatus(activityID: string, next: ActivityStatus, refresh: () => void) {
    toast.promise(
      async () => {
        await updateActivityStatus(activityID, next, await accessToken());
        refresh();
      },
      {
        loading: "Updating activity...",
        success: "Activity updated successfully",
        error: "Failed to update activity",
      },
    );
  }

  return (
    <>
      <Title title="Manage Activities" />
      <ActivityLibrary<Activity>
        renderItem={(item, refresh) => (
          <ViewActivityItem
            itemData={item}
            key={item.activityID}
            canPublish={role === "ADMIN"}
            handleUpdateActivityStatus={(id, next) => changeStatus(id, next, refresh)}
          />
        )}
      />
    </>
  );
}
