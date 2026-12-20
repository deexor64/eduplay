import { z } from "zod";
import { answer } from "./answers";
import { itemIDs, matchesTemplate, promptSchema, readExercise, responses } from "./contracts";
import { fillReview } from "./fillWords";
import { nameReview } from "./nameItems";
import { sortReview } from "./sortItems";

export const metadata = z.object({
  templateCode: z.string(),
  title: z.string(),
  section: z.string(),
  instructions: z.string(),
  grade: z.number(),
  difficulty: z.string(),
  subject: z.string(),
  status: z.string(),
  isScored: z.boolean(),
});
const snapshot = z.object({
  activity: metadata.extend({ revision: z.number().int().positive(), activityData: promptSchema }),
  answers: z.array(answer),
  feedback: z.record(z.boolean()),
});

export function readSnapshot(input: unknown) {
  const result = snapshot.safeParse(input);
  if (!result.success) return null;
  const { activity, answers, feedback } = result.data;
  const prompt = activity.activityData;
  if (
    !matchesTemplate(activity.templateCode, prompt) ||
    !responses(prompt, answers) ||
    itemIDs(prompt).some((id) => typeof feedback[id] !== "boolean")
  )
    return null;
  return result.data;
}

/** Read the pupil's saved state only. Historical marks and missing feedback stay as recorded. */
export function legacyReview(code: string, input: unknown) {
  if (code === "1-SortItems-tmpl") {
    const parsed = sortReview.safeParse(input);
    if (!parsed.success) return null;
    const { box, baskets } = parsed.data;
    const placed = baskets.flatMap(({ items }, index) =>
      items.map((item) => ({ item, basketID: "t" + (index + 1) })),
    );
    const items = [...placed.map((entry) => entry.item), ...box].map(({ type, value }, index) => ({
      type,
      value,
      itemID: "i" + (index + 1),
    }));
    const activityData = {
      kind: "sort" as const,
      items,
      baskets: baskets.map(({ basket }, index) => ({ basketID: "t" + (index + 1), title: basket })),
    };
    const answers = placed.map(({ basketID }, index) => ({
      itemID: items[index].itemID,
      value: basketID,
    }));
    return items.length ? { activityData, answers } : null;
  }
  const parsed =
    code === "2-FillWords-tmpl" ? fillReview.safeParse(input) : nameReview.safeParse(input);
  if (!parsed.success) return null;
  const data = parsed.data;
  const values = "used" in data ? data.used : data.answers;
  const content =
    "used" in data
      ? { paragraph: data.paragraph, options: data.options }
      : { items: data.items, showAnswerList: data.showAnswerList };
  const exercise = readExercise(code, content);
  if (!exercise || !values || values.length !== exercise.key.length) return null;
  return {
    activityData: exercise.prompt,
    answers: exercise.key.map(({ itemID }, index) => ({ itemID, value: values[index] })),
  };
}
