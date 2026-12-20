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
      <div className="bg-gradient-to-br from-pink-200 via-emerald-100 to-lime-100 text-blue-950 p-6 text-center max-w-lg">
        <img
          src="/images/assistant-normal.png"
          alt=""
          className="h-32 max-h-[25dvh] mx-auto mb-4"
        />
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
    </Dialog>
  );
}
