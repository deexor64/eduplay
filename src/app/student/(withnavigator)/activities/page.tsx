"use client";

import type { ComponentProps } from "react";
import ActivityLibrary from "@/components/activity/ActivityLibrary";
import Title from "@/components/student/Title";
import ViewActivityItem from "@/components/student/activity/ViewActivityItem";

type Activity = ComponentProps<typeof ViewActivityItem>["itemData"];

export default function Activities() {
  return (
    <>
      <Title title="Fun Learning Activities" imageUrl="/images/student/title-activities.png" />
      <ActivityLibrary<Activity>
        pupil
        renderItem={(item) => <ViewActivityItem itemData={item} key={item.activityID} />}
      />
    </>
  );
}
