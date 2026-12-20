import { z } from "zod";
import { normalize, type Answer } from "./answers";

const word = z.string().trim().min(1);
export const fillPrompt = z.object({
  kind: z.literal("fill"),
  segments: z.array(z.union([z.string(), z.object({ itemID: word })])),
  options: z.array(word).min(1),
});

const passage = z.object({
  paragraph: z.string().min(1),
  options: z.array(word).min(1),
});

export const fillReview = passage.extend({ used: z.array(z.string()) });

/** Positions, including repeated words, are distinct within a revision. */
export const fillWords = passage
  .extend({ used: z.array(z.never()).optional() })
  .strict()
  .transform(({ paragraph, options }, context) => {
    const segments: z.infer<typeof fillPrompt>["segments"] = [];
    const key: Answer[] = [];
    let cursor = 0;
    for (const match of paragraph.matchAll(/\[\[\[([^\[\]]+)\]\]\]/g)) {
      const itemID = "b" + (key.length + 1);
      segments.push(paragraph.slice(cursor, match.index), { itemID });
      key.push({ itemID, value: match[1].trim() });
      cursor = match.index + match[0].length;
    }
    segments.push(paragraph.slice(cursor));
    const choices = new Set(options.map(normalize));
    if (
      !key.length ||
      key.some((entry) => !choices.has(normalize(entry.value))) ||
      segments.some((part) => typeof part === "string" && /\[\[\[|\]\]\]/.test(part))
    ) {
      context.addIssue({
        code: "custom",
        message: "Add at least one complete [[[word]]] blank and include each word in the options.",
      });
      return z.NEVER;
    }
    return { prompt: { kind: "fill" as const, segments, options: options.sort() }, key };
  });
