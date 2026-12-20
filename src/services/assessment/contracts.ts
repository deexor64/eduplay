import { z } from "zod";
import { answer, parseAnswers } from "./answers";
import { fillWords, fillPrompt } from "./fillWords";
import { validImage } from "../media/references";
import { nameItems, namePrompt } from "./nameItems";
import { authoredSort, sortItems, sortPrompt } from "./sortItems";

const formats = {
  "2-FillWords-tmpl": { author: fillWords, kind: "fill" },
  "3-NameItems-tmpl": { author: nameItems, kind: "name" },
  "1-SortItems-tmpl": { author: sortItems, kind: "sort" },
} as const;

export const promptSchema = z.discriminatedUnion("kind", [fillPrompt, namePrompt, sortPrompt]);
export type Prompt = z.infer<typeof promptSchema>;
const versionOne = z.object({
  schemaVersion: z.literal(1),
  prompt: promptSchema,
  key: z.array(answer),
});
export type Exercise = z.infer<typeof versionOne>;

export function itemIDs(prompt: Prompt) {
  return prompt.kind === "fill"
    ? prompt.segments.flatMap((segment) => (typeof segment === "string" ? [] : [segment.itemID]))
    : prompt.items.map((item) => item.itemID);
}

export function images(prompt: Prompt) {
  if (prompt.kind === "name") return prompt.items.map((item) => item.image);
  if (prompt.kind === "sort")
    return prompt.items.filter((item) => item.type === "image").map((item) => item.value);
  return [];
}

export function responses(prompt: Prompt, input: unknown) {
  return parseAnswers(
    input,
    itemIDs(prompt),
    prompt.kind === "sort" ? prompt.baskets.map((basket) => basket.basketID) : undefined,
  );
}

export function matchesTemplate(code: string, prompt: Prompt) {
  return Object.entries(formats).some(([id, format]) => id === code && prompt.kind === format.kind);
}

/** Accept editor JSON only at the author boundary. Older rows are compiled on read. */
export function readExercise(code: string, raw: unknown, authoring = false): Exercise | null {
  const format = Object.entries(formats).find(([id]) => id === code)?.[1];
  if (!format) return null;
  if (!authoring && raw && typeof raw === "object" && "schemaVersion" in raw) {
    const parsed = versionOne.safeParse(raw);
    if (!parsed.success || parsed.data.prompt.kind !== format.kind) return null;
    const { prompt, key } = parsed.data;
    if (!responses(prompt, key)) return null;
    return parsed.data;
  }
  if (authoring && format.kind === "sort" && !authoredSort.safeParse(raw).success) return null;
  const parsed = format.author.safeParse(raw);
  if (!parsed.success) return null;
  if (authoring && !images(parsed.data.prompt).every(validImage)) return null;
  return { schemaVersion: 1, ...parsed.data };
}

/** Keep filenames such as dog.jpg out of scored prompts and accessible labels. */
export function pupilPrompt(prompt: Prompt): Prompt {
  if (prompt.kind === "name")
    return {
      ...prompt,
      items: prompt.items.map(({ itemID }) => ({ itemID, image: "picture/" + itemID })),
    };
  if (prompt.kind === "sort")
    return {
      ...prompt,
      items: prompt.items.map((item) =>
        item.type === "image" ? { ...item, value: "picture/" + item.itemID } : item,
      ),
    };
  return prompt;
}
