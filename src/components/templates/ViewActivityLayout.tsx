"use client";

import ActivityTitle from "@/components/templates/view/ActivityTitle";
import CoverImage from "@/components/templates/view/CoverImage";
import Footer from "@/components/templates/view/Footer";
import Instructions from "@/components/templates/view/Instructions";
import Guide from "@/components/templates/view/Guide";
import Celebration from "@/components/templates/view/Celebration";
import GuideButton from "@/components/templates/view/GuideButton";
import { useEffect, useState } from "react";
import Assistant from "@/components/student/Assistant";
import { useParams } from "next/navigation";
import { lazy, Suspense, useMemo } from "react";
import { accessToken } from "@/lib/supabaseBrowser";

export type ActivityViewMode = "VIEW" | "SAMPLE" | "PROGRESS" | "PREVIEW";

type ViewActivityLayoutProps = {
  viewMode: ActivityViewMode;
};

export interface ViewActivityProps {
  activityData: any;
  resetActivity: boolean;
  resultIndicator: boolean;
  setResetActivity: React.Dispatch<React.SetStateAction<boolean>>;
  setResultValidation: React.Dispatch<React.SetStateAction<{ status: boolean; message: string }>>;
  setResultData: React.Dispatch<
    React.SetStateAction<{
      score: {
        baseScore: number;
        maxScore: number;
        summery: string;
      };
      data: any;
    }>
  >;
}

export default function ViewActivityLayout(props: ViewActivityLayoutProps) {
  const params = useParams();
  // only one of these 3 available depending on viewMode
  const templateCode = params.templateCode as string;
  const activityID = params.activityID as string;
  const progressID = params.progressID as string;

  // Assistant
  const [assistantMessage, setAssistantMessage] = useState<{
    show: boolean;
    text: string;
    mood?: "happy" | "angry" | "sad" | "normal" | "scared" | "confused";
    type?: "normal" | "error" | "success" | "warning" | "info";
    question?: boolean;
    onAnswer?: (answer: boolean) => void;
  }>({ show: false, text: "" });

  // Guide
  const [unavailable, setUnavailable] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Celebration
  const [showCelebration, setShowCelebration] = useState(false);

  // Activity data recieved from server
  const [dbData, setDbData] = useState<{
    section: string;
    title: string;
    instructions: string;
    activityData: any;
    difficulty: string;
    subject: string;
    grade: number;
    isScored: boolean;
    status: string;
    templateCode: string;
  }>({
    section: "Section",
    title: "Title",
    instructions: "",
    activityData: {},
    difficulty: "",
    subject: "",
    grade: 0,
    isScored: false,
    status: "",
    templateCode: "",
  });

  function activityEndpoint() {
    switch (props.viewMode) {
      case "SAMPLE":
        return "/api/templates/sample?" + new URLSearchParams({ templateCode });
      case "PROGRESS":
        return "/api/progress/" + progressID;
      case "PREVIEW":
        return "/api/activities/" + activityID + "?preview=true";
      case "VIEW":
        return "/api/activities/" + activityID;
    }
  }

  async function fetchActivity() {
    const token = await accessToken();
    const response = await fetch(activityEndpoint(), {
      headers: { Authorization: "Bearer " + token },
    });
    if (!response.ok) return setUnavailable(true);
    const { data } = await response.json();
    if (props.viewMode === "PROGRESS") {
      setDbData(data.activity);
      setResultData({ score: data.score, data: data.data });
      setShowCelebration(true);
    } else {
      setDbData(props.viewMode === "SAMPLE" ? data.sampleActivity : data);
    }
  }

  useEffect(() => {
    fetchActivity().catch(() => setUnavailable(true));
  }, []);

  // Dynamically load template using template code
  const ViewActivityComponent = useMemo(() => {
    if (!dbData.templateCode) return null;
    return lazy(() => import(`@/templates/${dbData.templateCode}/View.tsx`));
  }, [dbData.templateCode]);

  // For activity -----------------------------------

  // Data used by the viewActivityComponent
  const [activityData, setActivityData] = useState<any>();

  // When toggled true student's work is reset
  const [resetActivity, setResetActivity] = useState<boolean>(false);

  // When toggled true a visual indication on correct and incorrect answers is shown
  const [resultIndicator, setResultIndicator] = useState<boolean>(false);

  // Gives a validation on the student's work at any time
  // Function doens't grade and score the activity,
  // only validations like if the student have completed the activity before submission etc
  const [resultValidation, setResultValidation] = useState<{ status: boolean; message: string }>({
    status: false,
    message: "",
  });

  // Gives the current state of the activity and the scoring
  // Data is used to restore the activity state for viewing progress
  const [resultData, setResultData] = useState<{
    score: { baseScore: number; maxScore: number; summery: string };
    data: any;
  }>({ score: { baseScore: 0, maxScore: 0, summery: "" }, data: {} });

  useEffect(() => {
    setActivityData(dbData.activityData);
  }, [dbData]);

  // ------------------------------------------------

  async function handleSubmit() {
    const valid = resultValidation;
    if (!valid.status) {
      setAssistantMessage({ show: true, text: valid.message });
      return;
    }

    // Close assistant
    setAssistantMessage({ show: false, text: "" });

    // If viewMode is not student view the acitivty is not submitted
    // Just indicate correct and incorrect answers,
    // celebrate a bit and leave
    if (props.viewMode !== "VIEW") {
      setResultIndicator(true);
      setShowCelebration(true);
      return;
    }

    // Progress is saved only for scored activities
    if (dbData.isScored) {
      const token = await accessToken();
      const form = JSON.stringify({ activityID, ...resultData });

      const url = `/api/progress`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      const resData = await res.json();

      if (resData.status) {
        setResultIndicator(true);
        setShowCelebration(true);
        setTimeout(() => {
          setShowCelebration(false);
          setAssistantMessage({ show: true, text: resData.data });
        }, 4000);
      } else {
        setAssistantMessage({ show: true, text: resData.data });
      }
    }

    // Celebration is shown regardless of graded or not
    setResultIndicator(true);
    setShowCelebration(true);
  }

  if (unavailable) return <main className="p-8">Activity unavailable.</main>;
  return (
    <>
      <div
        className="fixed inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url('/templates/${templateCode || dbData.templateCode}/activity-background.jpeg')`,
          backgroundAttachment: "fixed",
        }}
      >
        <div className="max-w-6xl mx-auto h-full overflow-y-auto p-4 pb-4 backdrop-blur-xs bg-transparent">
          {/* Cover image */}
          <CoverImage templateCode={dbData.templateCode}>
            {/* Activity title */}
            <ActivityTitle
              viewMode={props.viewMode}
              templateCode={templateCode || dbData.templateCode}
            >
              <span className="p-1 rounded-xl pl-2 pr-2 bg-stone-600/20 font-semibold text-amber-300 drop-shadow-sm">
                {dbData.section}
              </span>
              <span className="ml-2 text-gray-700">{dbData.title}</span>
            </ActivityTitle>
            {/* Instructions */}
            <Instructions instructions={dbData}>{dbData.instructions}</Instructions>
          </CoverImage>

          {/* Activity content */}
          <Suspense>
            {activityData && ViewActivityComponent ? (
              <ViewActivityComponent
                activityData={activityData}
                resetActivity={resetActivity}
                setResetActivity={setResetActivity}
                setResultValidation={setResultValidation}
                resultIndicator={resultIndicator}
                setResultData={setResultData}
              />
            ) : (
              <div className="flex items-center justify-center p-8 h-full">
                <div className="text-lg text-gray-600">Loading activity...</div>
              </div>
            )}
          </Suspense>

          {/* Footer */}
          <Footer
            viewMode={props.viewMode}
            setResetActivity={setResetActivity}
            setResultIndicator={setResultIndicator}
            setAssistantMessage={setAssistantMessage}
            handleSubmit={handleSubmit}
          />
        </div>

        {/* Assistant */}
        {/* Shown for notifications and error messages */}
        {assistantMessage.show && (
          <Assistant
            assistantMessage={assistantMessage}
            setAssistantMessage={setAssistantMessage}
          />
        )}

        {/* Guide */}
        {/* Not available for progress and scored activities */}
        {showGuide && (
          <Guide showGuide={showGuide} setShowGuide={setShowGuide} resultData={resultData} />
        )}

        {/* Celebration */}
        {showCelebration && (
          <Celebration
            showCelebration={showCelebration}
            setShowCelebration={setShowCelebration}
            score={resultData.score}
          />
        )}
      </div>

      {/* Guide toggle button  */}
      {(props.viewMode === "VIEW" || props.viewMode === "PREVIEW") && !dbData.isScored && (
        <GuideButton setShowGuide={setShowGuide} />
      )}
    </>
  );
}
