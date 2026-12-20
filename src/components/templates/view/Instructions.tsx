import InfoBadge from "@/components/shared/badges/InfoBadge";
import { ReactNode, useState } from "react";

type InstructionsProps = {
  instructions: {
    grade: number;
    subject: string;
    difficulty: string;
    isScored: boolean;
    status: string;
  };
  children: ReactNode;
};

export default function Instructions(props: InstructionsProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="bg-white/90 backdrop-blur p-3 rounded-xl shadow-sm relative transition-all duration-300">
      <button
        type="button"
        aria-expanded={open}
        className="cursor-pointer flex flex-wrap gap-2 min-h-11 items-center w-full"
        onClick={() => setOpen((v) => !v)}
      >
        {/* Heading */}
        <span className="text-base font-semibold text-gray-800 select-none">Instructions</span>

        {/* Info tags */}
        <span className="flex items-center gap-2 text-xs flex-wrap">
          {props.instructions.grade !== 0 && (
            <InfoBadge text={"GRADE " + String(props.instructions.grade)} colorTheme="blue" />
          )}
          {props.instructions.subject && (
            <InfoBadge text={props.instructions.subject} colorTheme="green" />
          )}
          {props.instructions.difficulty && (
            <InfoBadge text={props.instructions.difficulty} colorTheme="yellow" />
          )}
          {props.instructions.isScored && <InfoBadge text="SCORED" colorTheme="purple" />}
          {props.instructions.status === "UNPUBLISHED" && (
            <InfoBadge text={props.instructions.status} colorTheme="indigo" />
          )}
        </span>

        {/* Collapse icon */}
        <svg
          className={`w-5 h-5 text-gray-500 transform transition-transform duration-300 ml-auto ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <p className="text-lg text-gray-800 whitespace-pre-wrap break-words">{props.children}</p>
      )}
    </section>
  );
}
