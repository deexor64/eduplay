import { z } from "zod";

export const answer = z
  .object({
    itemID: z.string().min(1),
    value: z.string().refine((value) => Boolean(value.trim())),
  })
  .strict();

export type Answer = z.infer<typeof answer>;
export type Score = { baseScore: number; maxScore: number; summary: string };
export type Feedback = Record<string, boolean>;

export function normalize(value: string) {
  return value.trim().toLowerCase();
}

/** Preserve typed responses, but canonicalize order for storage and retries. */
export function parseAnswers(input: unknown, ids: string[], basketIDs?: string[]) {
  const parsed = z.array(answer).length(ids.length).safeParse(input);
  if (!parsed.success || !ids.length || new Set(ids).size !== ids.length) return null;
  const byID = new Map(parsed.data.map((entry) => [entry.itemID, entry]));
  if (byID.size !== ids.length || ids.some((id) => !byID.has(id))) return null;
  if (basketIDs && parsed.data.some((entry) => !basketIDs.includes(entry.value))) return null;
  return ids.map((id) => byID.get(id)!);
}

/** Called with complete validated answers for scoring, or partial answers for the practice guide. */
export function evaluate(key: Answer[], responses: Answer[]) {
  const values = new Map(responses.map((entry) => [entry.itemID, entry.value]));
  const feedback: Feedback = {};
  let correct = 0;
  for (const { itemID, value } of key) {
    feedback[itemID] = normalize(value) === normalize(values.get(itemID) ?? "");
    if (feedback[itemID]) correct++;
  }
  return {
    feedback,
    score: {
      baseScore: Math.round((100 * correct) / key.length),
      maxScore: 100,
      summary: correct + " out of " + key.length + " correct.",
    },
  };
}
