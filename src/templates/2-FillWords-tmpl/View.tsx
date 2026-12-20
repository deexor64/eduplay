"use client";

import { normalize } from "@/services/assessment/answers";
import { feedbackStyle, Mark, type PlayerProps } from "@/components/templates/view/Response";

export default function FillWords({
  prompt,
  values,
  feedback,
  locked,
  onChange,
}: PlayerProps<"fill">) {
  const remaining = Object.values(values).map(normalize);
  return (
    <section className="mb-6 bg-white p-4 rounded-xl shadow-md">
      <h2 className="text-xl font-semibold mb-4">Fill in the Missing Words</h2>
      <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200 min-h-70">
        <h3 className="text-lg font-semibold mb-3 text-gray-800">Paragraph</h3>
        <div className="text-gray-800 leading-10 text-lg whitespace-pre-wrap break-words">
          {prompt.segments.map((part) => {
            if (typeof part === "string") return part;
            const { itemID } = part;
            const value = values[itemID] ?? "";
            const correct = feedback?.[itemID];
            return (
              <span key={itemID}>
                <input
                  aria-label={"Blank " + itemID.slice(1)}
                  aria-describedby={feedback ? "feedback-" + itemID : undefined}
                  readOnly={locked}
                  className={
                    "inline-block px-1 mx-1 min-h-11 rounded border-2 text-center font-medium " +
                    feedbackStyle(correct)
                  }
                  style={{
                    width: Math.max(80, value.length * 10 + 20),
                    maxWidth: "calc(100% - 0.5rem)",
                  }}
                  value={value}
                  onChange={(event) => onChange(itemID, event.target.value)}
                />
                <Mark itemID={itemID} correct={correct} />
              </span>
            );
          })}
        </div>
      </div>
      <h3 className="text-lg font-semibold mb-3 text-gray-800">Available Words</h3>
      <div className="flex flex-wrap gap-2">
        {prompt.options.map((option, index) => {
          const used = remaining.indexOf(normalize(option));
          if (used !== -1) remaining.splice(used, 1);
          return (
            <div
              key={index}
              className={
                "px-4 py-2 rounded-lg border font-medium " +
                (used !== -1
                  ? "bg-gray-100 text-gray-500 line-through"
                  : "bg-blue-100 text-blue-800 border-blue-300")
              }
            >
              {option}
            </div>
          );
        })}
      </div>
    </section>
  );
}
