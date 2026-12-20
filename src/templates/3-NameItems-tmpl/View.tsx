"use client";

import PrivateImage from "@/components/shared/PrivateImage";
import { feedbackStyle, Mark, type PlayerProps } from "@/components/templates/view/Response";

export default function NameItems({
  prompt,
  values,
  feedback,
  locked,
  onChange,
}: PlayerProps<"name">) {
  return (
    <section className="mb-6 bg-yellow-950/20 p-4 rounded-xl shadow-md">
      <h2 className="text-xl font-semibold mb-4">Name the Items</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {prompt.items.map(({ itemID, image }, index) => (
          <div key={itemID} className="bg-white/60 p-4 rounded-lg shadow-md">
            <div className="aspect-square mb-4 bg-white rounded border border-gray-400 flex items-center justify-center overflow-hidden">
              <PrivateImage
                src={image}
                alt={"Item " + (index + 1)}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <input
              aria-label={"Name for item " + (index + 1)}
              aria-describedby={feedback ? "feedback-" + itemID : undefined}
              readOnly={locked}
              className={
                "w-full p-2 border-2 rounded text-center font-medium " +
                feedbackStyle(feedback?.[itemID])
              }
              placeholder="Enter name..."
              value={values[itemID] ?? ""}
              onChange={(event) => onChange(itemID, event.target.value)}
            />
            <Mark itemID={itemID} correct={feedback?.[itemID]} />
          </div>
        ))}
      </div>
      {prompt.options.length > 0 && (
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h3 className="text-lg font-semibold mb-3 text-gray-800">Available Answers</h3>
          <div className="flex flex-wrap gap-2">
            {prompt.options.map((word, index) => (
              <div
                key={index}
                className="px-4 py-2 bg-white text-gray-800 rounded-lg border border-blue-200 font-medium"
              >
                {word}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
