import { z } from "zod";
import { normalize } from "./answers";

const text = z.string().trim().min(1);
const item = z
  .object({
    basket: text,
    type: z.enum(["text", "image"]),
    value: text,
    label: z.string().optional(),
  })
  .strict();
const basket = z.object({ basket: text, items: z.array(item) }).strict();
export const sortReview = z.object({ box: z.array(item), baskets: z.array(basket).min(1) });
export const sortPrompt = z.object({
  kind: z.literal("sort"),
  items: z.array(z.object({ itemID: text, type: z.enum(["text", "image"]), value: text })).min(1),
  baskets: z.array(z.object({ basketID: text, title: text })).min(1),
});

export const authoredSort = sortReview
  .extend({
    box: z.array(item.refine((entry) => entry.type !== "image" || Boolean(entry.label?.trim()))),
  })
  .strict();

export const sortItems = sortReview.strict().transform(({ box, baskets }, context) => {
  const targets = baskets.map(({ basket }, index) => ({
    basketID: "t" + (index + 1),
    title: basket,
  }));
  const ids = new Map(targets.map((target) => [target.title, target.basketID]));
  const titles = new Set(targets.map((target) => normalize(target.title)));
  if (
    !box.length ||
    titles.size !== baskets.length ||
    baskets.some((target) => target.items.length) ||
    box.some((entry) => !ids.has(entry.basket))
  ) {
    context.addIssue({
      code: "custom",
      message: "Use distinct empty baskets and assign every item to one basket.",
    });
    return z.NEVER;
  }
  // Editors group by basket. Order the visible items independently of the solution.
  const ordered = [...box].sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
  const items = ordered.map(({ type, value }, index) => ({
    itemID: "i" + (index + 1),
    type,
    value,
  }));
  return {
    prompt: { kind: "sort" as const, items, baskets: targets },
    key: ordered.map(({ basket }, index) => ({
      itemID: items[index].itemID,
      value: ids.get(basket)!,
    })),
  };
});
