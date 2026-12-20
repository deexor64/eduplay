"use client";

import { DndContext, rectIntersection, useDraggable, useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import PrivateImage from "@/components/shared/PrivateImage";
import { feedbackStyle, Mark, type PlayerProps } from "@/components/templates/view/Response";

type SortProps = PlayerProps<"sort">;
type Item = SortProps["prompt"]["items"][number];

function DraggableItem({
  item,
  locked,
  correct,
}: {
  item: Item;
  locked: boolean;
  correct?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: item.itemID,
    disabled: locked,
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{
        transform: transform
          ? "translate(" + transform.x + "px, " + transform.y + "px)"
          : undefined,
      }}
      className={
        "h-fit inline-flex items-center justify-center font-semibold rounded-xl border shadow-sm select-none touch-none p-2 " +
        (locked ? "" : "cursor-grab ") +
        feedbackStyle(correct)
      }
    >
      {item.type === "image" ? (
        <PrivateImage
          src={item.value}
          alt={"Item " + item.itemID.slice(1)}
          className="h-20 w-fit object-contain"
        />
      ) : (
        item.value
      )}
      <Mark correct={correct} />
    </div>
  );
}

function Zone({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className="min-h-[80px] bg-white rounded-lg p-2 border border-dashed border-gray-300 flex flex-wrap gap-2 items-start"
    >
      {children}
    </div>
  );
}

export default function SortItems({ prompt, values, feedback, locked, onChange }: SortProps) {
  function zone(id: string) {
    return (
      <Zone id={id}>
        {prompt.items
          .filter((item) => (values[item.itemID] || "box") === id)
          .map((item) => (
            <DraggableItem
              key={item.itemID}
              item={item}
              locked={locked}
              correct={feedback?.[item.itemID]}
            />
          ))}
      </Zone>
    );
  }
  return (
    <DndContext
      collisionDetection={rectIntersection}
      onDragEnd={({ active, over }) => {
        if (over && !locked) onChange(String(active.id), over.id === "box" ? "" : String(over.id));
      }}
    >
      <section className="mb-6 bg-white p-4 rounded-xl shadow-md min-h-60">
        <h2 className="text-xl font-semibold mb-4">Items to Sort</h2>
        {zone("box")}
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
        {prompt.baskets.map(({ basketID, title }) => (
          <div
            key={basketID}
            className="bg-gray-50 border-2 border-dashed border-gray-300 p-4 rounded-xl min-h-[120px]"
          >
            <h3 className="text-lg font-semibold mb-2 text-gray-900">{title}</h3>
            {zone(basketID)}
          </div>
        ))}
      </section>
    </DndContext>
  );
}
