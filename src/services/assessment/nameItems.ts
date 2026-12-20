import { z } from "zod";

const text = z.string().trim().min(1);
const pictures = z.object({
  items: z.array(z.object({ image: text, name: text }).strict()).min(1),
  showAnswerList: z.boolean(),
});

export const nameReview = pictures.extend({ answers: z.array(z.string()) });
export const namePrompt = z.object({
  kind: z.literal("name"),
  items: z.array(z.object({ itemID: text, image: text })).min(1),
  options: z.array(text),
});

export const nameItems = pictures.strict().transform(({ items, showAnswerList }) => ({
  prompt: {
    kind: "name" as const,
    items: items.map(({ image }, index) => ({ itemID: "i" + (index + 1), image })),
    options: showAnswerList ? items.map((item) => item.name).sort() : [],
  },
  key: items.map(({ name }, index) => ({ itemID: "i" + (index + 1), value: name })),
}));
