import type { AssistantProps } from "@/components/student/Assistant";

type FooterProps = {
  openGuide?: () => void;
  scored: boolean;
  saving: boolean;
  setAssistantMessage: AssistantProps["setAssistantMessage"];
  handleSubmit: () => void;
  reset: () => void;
};

export default function Footer(props: FooterProps) {
  function handleSubmit() {
    props.setAssistantMessage({
      show: true,
      text: "Ready to check your answers?",
      question: true,
      onAnswer: (answer: boolean) => {
        if (answer) {
          props.handleSubmit();
          return;
        }
        props.setAssistantMessage({ show: false, text: "" });
      },
    });
  }

  function handleActivityReset() {
    props.setAssistantMessage({
      show: true,
      text: "Reset this activity and clear your answers?",
      question: true,
      onAnswer: (answer: boolean) => {
        if (answer) {
          props.reset();
        }
        props.setAssistantMessage({ show: false, text: "" });
      },
    });
  }

  return (
    <footer
      className="sticky bottom-0 left-0 w-full flex flex-col items-center gap-2 p-3 bg-yellow-950/20 backdrop-blur-md
    shadow-2xl rounded-full z-20"
    >
      <div className="flex flex-wrap justify-center gap-2">
        <button
          disabled={props.saving}
          className="cursor-pointer flex items-center gap-2 font-semibold min-h-11 px-4 rounded-full transition-all duration-75
          bg-green-700 text-white shadow-[0_4px_0_#15803d] active:shadow-[0_1px_0_#15803d] active:translate-y-[3px]
          hover:bg-green-700 text-base"
          onClick={() => handleSubmit()}
        >
          {props.scored ? <span>{props.saving ? "Saving…" : "Submit"}</span> : <span>Check</span>}
        </button>
        <button
          disabled={props.saving}
          className="cursor-pointer flex items-center gap-2 font-semibold min-h-11 px-4 rounded-full transition-all duration-75
          bg-red-700 text-white shadow-[0_4px_0_#b91c1c] active:shadow-[0_1px_0_#b91c1c] active:translate-y-[3px]
          hover:bg-red-600 text-base"
          onClick={() => handleActivityReset()}
        >
          <span>Reset</span>
        </button>
        {props.openGuide && (
          <button
            type="button"
            aria-label="Show Guide"
            className="rounded-full min-h-11 px-4 bg-blue-700 text-white font-semibold"
            onClick={props.openGuide}
          >
            Guide
          </button>
        )}
      </div>
    </footer>
  );
}
