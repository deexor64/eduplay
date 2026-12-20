"use client";

import { DndContext, rectIntersection, useDraggable, useDroppable } from "@dnd-kit/core";
import { useState, type ReactNode } from "react";
import PrivateImage from "@/components/shared/PrivateImage";
import { feedbackStyle, Mark, type PlayerProps } from "@/components/templates/view/Response";

type SortProps = PlayerProps<"sort">;
type Item = SortProps["prompt"]["items"][number];

function ItemContent({ item }: { item: Item }) {
  return item.type === "image" ? (
    <PrivateImage
      src={item.value}
      alt={"Item " + item.itemID.slice(1)}
      className="h-20 max-w-full object-contain"
    />
  ) : (
    <span className="break-words min-w-0">{item.value}</span>
  );
}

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
      {...(locked ? {} : attributes)}
      {...listeners}
      style={{
        transform: transform
          ? "translate(" + transform.x + "px, " + transform.y + "px)"
          : undefined,
      }}
      className={
        "max-w-full min-h-11 h-fit inline-flex items-center justify-center font-semibold rounded-xl border shadow-sm select-none touch-none p-2 " +
        (locked ? "" : "cursor-grab ") +
        feedbackStyle(correct)
      }
    >
      <ItemContent item={item} />
      <Mark itemID={item.itemID} correct={correct} />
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
  const [useMenus, setUseMenus] = useState(false);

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
    <>
      {!locked && (
        <div className="mb-3 p-3 bg-white rounded-xl flex flex-wrap gap-3 items-center justify-between">
          <p>
            {useMenus
              ? "Choose a basket for each item."
              : "Drag each item or choose baskets from a list."}
          </p>
          <button
            type="button"
            className="min-h-11 px-4 bg-blue-700 text-white rounded-lg"
            onClick={() => setUseMenus((current) => !current)}
          >
            {useMenus ? "Drag items" : "Choose baskets"}
          </button>
        </div>
      )}
      {useMenus ? (
        <section className="p-4 mb-6 rounded-xl bg-white space-y-3">
          <h2 className="text-xl font-semibold">Items to Sort</h2>
          {prompt.items.map((item, index) => {
            const { itemID } = item;
            const correct = feedback?.[itemID];
            return (
              <div
                key={itemID}
                className={
                  "p-3 border rounded-xl flex flex-wrap gap-3 items-center " +
                  feedbackStyle(correct)
                }
              >
                <label className="flex flex-wrap items-center gap-2 min-w-0" htmlFor={itemID}>
                  <span>Basket {item.type === "text" ? "for item " + (index + 1) : "for"}</span>
                  <ItemContent item={item} />
                </label>
                <select
                  id={itemID}
                  className="max-w-full min-h-11 p-2 border rounded-md bg-white text-gray-900"
                  value={values[itemID] ?? ""}
                  disabled={locked}
                  aria-describedby={correct === undefined ? undefined : "feedback-" + itemID}
                  onChange={(event) => onChange(itemID, event.target.value)}
                >
                  <option value="">Unsorted</option>
                  {prompt.baskets.map(({ basketID, title }) => (
                    <option key={basketID} value={basketID}>
                      {title}
                    </option>
                  ))}
                </select>
                <Mark itemID={itemID} correct={correct} />
              </div>
            );
          })}
        </section>
      ) : (
        <DndContext
          collisionDetection={rectIntersection}
          onDragEnd={({ active, over }) => {
            if (over && !locked)
              onChange(String(active.id), over.id === "box" ? "" : String(over.id));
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
      )}
    </>
  );
}
