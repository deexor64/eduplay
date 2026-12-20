import { useState } from "react";
import Dialog from "@/components/shared/Dialog";

type Message = {
  show: boolean;
  text: string;
  mood?: "happy" | "angry" | "sad" | "normal" | "scared" | "confused";
  type?: "normal" | "error" | "success" | "warning" | "info";
  question?: boolean;
  onAnswer?: (answer: boolean) => void;
};

export type AssistantProps = {
  assistantMessage: Message;
  setAssistantMessage: React.Dispatch<React.SetStateAction<Message>>;
};

export default function Assistant({ assistantMessage, setAssistantMessage }: AssistantProps) {
  const { show, text, question, onAnswer } = assistantMessage;
  if (!show) return null;

  function dismiss() {
    if (question) onAnswer?.(false);
    else setAssistantMessage({ show: false, text: "" });
  }

  return (
    <Dialog key={text} label={text} onDismiss={dismiss}>
      <div className="pointer-events-none grid h-[90dvh] w-[94vw] grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-4 pb-[2dvh]">
        <div className="pointer-events-auto justify-self-center rounded-2xl bg-gradient-to-br from-pink-200 via-emerald-100 to-lime-100 text-blue-950 p-6 text-center max-w-lg">
          <p className="text-xl font-bold">{text}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-4 font-bold text-white">
            {question && (
              <button
                className="bg-green-700 px-6 py-3 rounded-full"
                onClick={() => onAnswer?.(true)}
              >
                Yes
              </button>
            )}
            <button className="bg-blue-800 px-6 py-3 rounded-full" onClick={dismiss}>
              {question ? "No" : "Close"}
            </button>
          </div>
        </div>
        <Character />
      </div>
    </Dialog>
  );
}

// The original 400 ms entrance reaches its overshoot at 70% and then settles.
const entrance = {
  loading: "motion-safe:opacity-0 motion-safe:transform-[translate(-60px,60px)_scale(0.3)]",
  pop: "motion-safe:duration-[280ms] motion-safe:transform-[translate(10px,-10px)_scale(1.05)]",
  rest: "motion-safe:duration-[120ms]",
};

function Character() {
  const [phase, setPhase] = useState<keyof typeof entrance>("loading");

  return (
    <img
      src="/images/assistant-normal.png"
      alt=""
      className={`block! self-end justify-self-start ml-[min(5vw,4rem)] h-[min(70dvh,680px)] max-h-full w-auto max-w-[calc(100%-min(5vw,4rem))] object-contain object-[left_bottom] motion-safe:transition-[opacity,transform] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] ${entrance[phase]}`}
      onLoad={() => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setPhase(reduced ? "rest" : "pop");
      }}
      onTransitionEnd={(event) => {
        if (event.propertyName === "transform" && phase === "pop") setPhase("rest");
      }}
    />
  );
}
