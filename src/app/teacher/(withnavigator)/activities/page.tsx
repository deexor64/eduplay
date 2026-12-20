"use client";

import Title from "@/components/shared/headings/Title";
import FilterWrapper from "@/components/shared/filter/FilterWrapper";
import InputFilter from "@/components/shared/filter/InputFilter";
import OptionFilter from "@/components/shared/filter/OptionFilter";
import Paginator from "@/components/shared/pagination/Paginator";
import ViewActivityItem from "@/components/activity/ViewActivityItem";
import { useContext, useEffect, useState } from "react";
import cleanParams from "@/lib/utils/cleanParams";
import toast from "react-hot-toast";
import { ActivityDifficulty, ActivityStatus, Subject, UserStatus } from "@prisma/client";
import { updateActivityStatus } from "@/actions/activity/updateActivityStatus";
import { accessToken } from "@/lib/supabaseBrowser";
import { AuthContext } from "@/contexts/AuthProvider";
import { ListLoading } from "@/components/shared/loading/ListLoading";
import Unauthorized from "@/components/shared/loading/Unauthorized";

export default function Activities() {
  const { role, status } = useContext(AuthContext);
  if (status != UserStatus.ACTIVE) {
    return <Unauthorized />;
  }

  const [dbData, setDbData] = useState<{
    activities: Array<{
      activityID: string;
      title: string;
      status: ActivityStatus;
      subject: Subject;
      grade?: 1 | 2 | 3 | 4 | 5;
      isScored: boolean;
      difficulty?: ActivityDifficulty;
      section: string;
      newActivity: boolean;
    }>;
    total: number;
  } | null>(null);

  const [filter, setFilter] = useState({
    section: undefined,
    title: undefined,
    status: undefined,
    grade: undefined,
    difficulty: undefined,
    subject: undefined,
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
  });

  const [triggerFilter, setTriggerFilter] = useState(false);

  function activitiesQuery(): URLSearchParams {
    // params
    const params = cleanParams({
      ...filter,
      ...pagination,
    });
    return new URLSearchParams(params);
  }

  async function fetchActivities() {
    const params = activitiesQuery();
    const url = `/api/activities?${params}`;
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

  useEffect(() => {
    setTriggerFilter(false);
    fetchActivities();
  }, [triggerFilter, pagination]);

  async function handleUpdateActivityStatus(activityID: string, status: ActivityStatus) {
    const token = await accessToken();

    toast.promise(updateActivityStatus(activityID, status, token), {
      loading: "Updating activity...",
      success: () => {
        fetchActivities();
        return "Activity updated successfully";
      },
      error: "Failed to update activity",
    });
  }

  return (
    <>
      {/* Title */}
      <Title title="Manage Activities" />

      {/* Filters */}
      <FilterWrapper>
        <OptionFilter
          filterKey="subject"
          values={Object.values(Subject)}
          setFilter={setFilter}
          setTriggerFilter={setTriggerFilter}
        >
          Subject
        </OptionFilter>
        <OptionFilter
          filterKey="grade"
          values={["1", "2", "3", "4", "5"]}
          setFilter={setFilter}
          setTriggerFilter={setTriggerFilter}
        >
          Grade
        </OptionFilter>
        <InputFilter filterKey="section" setFilter={setFilter} setTriggerFilter={setTriggerFilter}>
          Section
        </InputFilter>
        <InputFilter filterKey="title" setFilter={setFilter} setTriggerFilter={setTriggerFilter}>
          Title
        </InputFilter>
        <OptionFilter
          filterKey="difficulty"
          values={Object.values(ActivityDifficulty)}
          setFilter={setFilter}
          setTriggerFilter={setTriggerFilter}
        >
          Difficulty
        </OptionFilter>
        <OptionFilter
          filterKey="status"
          values={Object.values(ActivityStatus)}
          setFilter={setFilter}
          setTriggerFilter={setTriggerFilter}
        >
          Status
        </OptionFilter>
      </FilterWrapper>

      {/* Info */}
      <div className="w-full min-h-[calc(100vh-380px)] table-auto text-left">
        {!dbData ? (
          <ListLoading />
        ) : dbData.activities.length === 0 ? (
          <div className="text-center text-gray-500 py-8">Nothing to display</div>
        ) : (
          dbData.activities.map((item) => (
            <ViewActivityItem
              itemData={item}
              canPublish={role === "ADMIN"}
              handleUpdateActivityStatus={handleUpdateActivityStatus}
              key={item.activityID}
            />
          ))
        )}
      </div>

      {/* paginator */}
      <Paginator
        totalItems={dbData ? dbData.total : 0}
        pagination={pagination}
        setPagination={setPagination}
      />
    </>
  );
}
