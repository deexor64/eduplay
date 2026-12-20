"use client";

import Retry from "@/components/shared/loading/Retry";
import ActivityTitle from "./view/ActivityTitle";
import CoverImage from "./view/CoverImage";
import Footer from "./view/Footer";
import Instructions from "./view/Instructions";
import Guide from "./view/Guide";
import Celebration from "./view/Celebration";
import { useEffect, useState } from "react";
import Assistant, { type AssistantProps } from "@/components/student/Assistant";
import { useParams } from "next/navigation";
import { accessToken } from "@/lib/supabaseBrowser";
import { evaluate, type Answer, type Score, type Feedback } from "@/services/assessment/answers";
import { itemIDs, type Prompt } from "@/services/assessment/contracts";
import FillWords from "@/templates/2-FillWords-tmpl/View";
import NameItems from "@/templates/3-NameItems-tmpl/View";
import SortItems from "@/templates/1-SortItems-tmpl/View";

import type { ActivityViewMode } from "@/lib/utils/types";

type Activity = {
  section: string;
  title: string;
  instructions: string;
  grade: number;
  difficulty: string;
  subject: string;
  status: string;
  templateCode: string;
  activityData: Prompt;
  isScored: boolean;
  revision?: number;
  practiceKey?: Answer[];
};
type Result = { score: Score; feedback?: Feedback; legacy?: boolean };
type Lesson = { activity?: Activity; answers?: Answer[]; result?: Result };

export default function ViewActivityLayout({ viewMode }: { viewMode: ActivityViewMode }) {
  const { templateCode, activityID, progressID } = useParams<{
    templateCode: string;
    activityID: string;
    progressID: string;
  }>();
  const endpoints = {
    SAMPLE: "/api/templates/sample?" + new URLSearchParams({ templateCode }),
    PROGRESS: "/api/progress/" + progressID,
    PREVIEW: "/api/activities/" + activityID + "?preview=true",
    VIEW: "/api/activities/" + activityID,
  };
  const endpoint = endpoints[viewMode];
  const [attempt, setAttempt] = useState(0);
  const [lesson, setLesson] = useState<Lesson>();
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const token = await accessToken();
      const response = await fetch(endpoint, {
        signal: controller.signal,
        headers: { Authorization: "Bearer " + token },
      });
      if (!response.ok) throw Error();
      const { data } = await response.json();
      if (controller.signal.aborted) return;
      if (viewMode === "PROGRESS") {
        const { activity, answers, score, feedback, legacy } = data;
        setLesson({ activity, answers, result: { score, feedback, legacy } });
      } else {
        setLesson({ activity: viewMode === "SAMPLE" ? data.sampleActivity : data });
      }
    }
    setUnavailable(false);
    setLesson(undefined);
    load().catch(() => {
      if (!controller.signal.aborted) setUnavailable(true);
    });
    return () => controller.abort();
  }, [endpoint, viewMode, attempt]);

  if (unavailable)
    return (
      <main className="p-8">
        <Retry onRetry={() => setAttempt((value) => value + 1)}>Activity unavailable.</Retry>
      </main>
    );
  if (!lesson)
    return (
      <main className="p-8">
        <p role="status">Loading activity…</p>
      </main>
    );
  if (!lesson.activity) {
    const score = lesson.result?.score;
    return (
      <main className="p-8">
        <h1>Saved result</h1>
        <p>
          {score?.baseScore} / {score?.maxScore} · {score?.summary}
        </p>
        <p>The original activity details are unavailable.</p>
      </main>
    );
  }
  return (
    <Player
      key={endpoint}
      activityID={activityID}
      viewMode={viewMode}
      activity={lesson.activity}
      initial={lesson}
    />
  );
}

function Player({
  activityID,
  viewMode,
  activity,
  initial,
}: {
  activityID: string;
  viewMode: ActivityViewMode;
  activity: Activity;
  initial: Lesson;
}) {
  const [assistantMessage, setAssistantMessage] = useState<AssistantProps["assistantMessage"]>({
    show: false,
    text: "",
  });
  const [showGuide, setShowGuide] = useState(false);
  const [showCelebration, setShowCelebration] = useState(Boolean(initial.result));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((initial.answers ?? []).map(({ itemID, value }) => [itemID, value])),
  );
  const [result, setResult] = useState(initial.result);
  const [saving, setSaving] = useState(false);
  const prompt = activity.activityData;
  const scored = viewMode === "VIEW" && activity.isScored;
  const review = viewMode === "PROGRESS" || (scored && Boolean(result));
  const answers = itemIDs(prompt).map((itemID) => ({ itemID, value: values[itemID] ?? "" }));
  const practice = activity.practiceKey && evaluate(activity.practiceKey, answers);

  function message(text: string) {
    setAssistantMessage({ show: true, text });
  }

  async function handleSubmit() {
    if (saving || review) return;
    if (answers.some((entry) => !entry.value.trim())) {
      message(prompt.kind === "sort" ? "Please sort every item." : "Please complete every answer.");
      return;
    }
    setAssistantMessage({ show: false, text: "" });
    if (!scored && practice) {
      setResult(practice);
      setShowCelebration(true);
      return;
    }
    if (!scored) return;
    setSaving(true);
    try {
      const token = await accessToken();
      const response = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ activityID, revision: activity.revision, answers }),
      });
      const { status, data } = await response.json();
      if (!response.ok || !status || !data?.progressID || !data.score || !data.feedback) {
        if (response.status === 409 && typeof data === "string") return message(data);
        throw Error();
      }
      setResult(data);
      setShowCelebration(true);
    } catch {
      message("We couldn't confirm your save. Your answers are still here. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const controls = {
    values,
    feedback: result?.feedback,
    locked: review || saving,
    onChange(itemID: string, value: string) {
      setResult(undefined);
      setValues((current) => ({ ...current, [itemID]: value }));
    },
  };
  return (
    <div
      className="fixed inset-0 bg-cover bg-center"
      style={{
        backgroundImage: "url('/templates/" + activity.templateCode + "/activity-background.jpeg')",
      }}
    >
      <div className="max-w-6xl mx-auto h-full overflow-y-auto scroll-pb-28 p-2 sm:p-4 backdrop-blur-xs bg-transparent">
        <CoverImage templateCode={activity.templateCode}>
          <ActivityTitle viewMode={viewMode} templateCode={activity.templateCode}>
            <span className="p-1 rounded-xl pl-2 pr-2 bg-stone-700 font-semibold text-white drop-shadow-sm">
              {activity.section}
            </span>
            <span className="ml-2 text-gray-700">{activity.title}</span>
          </ActivityTitle>
          <Instructions instructions={activity}>{activity.instructions}</Instructions>
        </CoverImage>
        {prompt.kind === "fill" && <FillWords prompt={prompt} {...controls} />}
        {prompt.kind === "name" && <NameItems prompt={prompt} {...controls} />}
        {prompt.kind === "sort" && <SortItems prompt={prompt} {...controls} />}
        {review && result ? (
          <footer className="sticky bottom-0 rounded-xl bg-white text-center p-3">
            <button
              className="min-h-11 text-blue-800 font-semibold underline"
              onClick={() => setShowCelebration(true)}
            >
              {result.legacy ? "Historical result" : "Saved result"} · {result.score.baseScore} /{" "}
              {result.score.maxScore}
            </button>
          </footer>
        ) : (
          <Footer
            openGuide={
              (viewMode === "VIEW" || viewMode === "PREVIEW") && !activity.isScored
                ? () => setShowGuide(true)
                : undefined
            }
            scored={scored}
            saving={saving}
            setAssistantMessage={setAssistantMessage}
            handleSubmit={handleSubmit}
            reset={() => {
              setValues({});
              setResult(undefined);
            }}
          />
        )}
      </div>
      {assistantMessage.show && (
        <Assistant assistantMessage={assistantMessage} setAssistantMessage={setAssistantMessage} />
      )}
      {showGuide && practice && (
        <Guide showGuide={showGuide} setShowGuide={setShowGuide} resultData={practice} />
      )}
      {showCelebration && result && (
        <Celebration
          showCelebration={showCelebration}
          setShowCelebration={setShowCelebration}
          score={result.score}
        />
      )}
    </div>
  );
}
