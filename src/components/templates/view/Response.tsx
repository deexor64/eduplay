import type { Feedback } from "@/services/assessment/answers";
import type { Prompt } from "@/services/assessment/contracts";

export type PlayerProps<Kind extends Prompt["kind"]> = {
  prompt: Extract<Prompt, { kind: Kind }>;
  values: Record<string, string>;
  feedback?: Feedback;
  locked: boolean;
  onChange: (itemID: string, value: string) => void;
};

export function feedbackStyle(correct?: boolean) {
  if (correct === undefined) return "bg-white border-gray-300 text-gray-800";
  return correct
    ? "border-green-500 bg-green-50 text-green-800"
    : "border-red-500 bg-red-50 text-red-800";
}

export function Mark({ correct, itemID }: { correct?: boolean; itemID: string }) {
  if (correct === undefined) return null;
  return (
    <span id={"feedback-" + itemID} className={correct ? "text-green-800" : "text-red-800"}>
      {correct ? " ✓ Correct" : " ✗ Incorrect"}
    </span>
  );
}
