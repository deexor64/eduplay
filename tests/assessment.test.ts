import { randomUUID } from "node:crypto";
import { submission } from "@/validators/progress/createProgressValidator";
import { legacyReview, readSnapshot } from "@/services/assessment/review";
import fill from "@/templates/2-FillWords-tmpl/meta.json";
import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, parseAnswers } from "@/services/assessment/answers";
import { fillWords, fillReview } from "@/services/assessment/fillWords";
import { pupilPrompt, readExercise, responses } from "@/services/assessment/contracts";
import name from "@/templates/3-NameItems-tmpl/meta.json";
import sort from "@/templates/1-SortItems-tmpl/meta.json";

const passage = {
  paragraph: "[[[fox]]] and [[[dog]]] met [[[fox]]] and [[[hen]]].",
  options: ["fox", "dog", "hen", "cat"],
};
test("Fill Words separates the passage and key, preserving repeated blanks", () => {
  const { prompt, key } = fillWords.parse(passage);
  assert.deepEqual(prompt.options, ["cat", "dog", "fox", "hen"]);
  assert.doesNotMatch(JSON.stringify(prompt.segments), /fox|dog|hen|\[\[\[/);
  for (const paragraph of ["none", "[[[ ]]]", "[[[bad", "[[[fox]]] [[[", "[[[missing]]]"]) {
    assert.equal(fillWords.safeParse({ ...passage, paragraph }).success, false);
  }
  const saved = fillReview.parse({ ...passage, used: [" FOX ", "dog", "fox", "cat"] });
  const ids = key.map((entry) => entry.itemID);
  const answers = saved.used.map((value, index) => ({ itemID: ids[index], value }));
  assert.deepEqual(parseAnswers([...answers].reverse(), ids), answers);
  assert.equal(evaluate(key, answers).score.baseScore, 75);
  const invalidFirst = [
    answers[1],
    { itemID: "extra", value: "fox" },
    { itemID: "b1", value: " " },
    { ...answers[0], score: 100 },
  ];
  const malformed = invalidFirst.map((first) => [first, ...answers.slice(1)]);
  for (const invalid of [answers.slice(1), [...answers, answers[0]], ...malformed]) {
    assert.equal(parseAnswers(invalid, ids), null);
  }
});

test("Name Items hides names and keeps duplicate images distinct", () => {
  const { items } = name.sampleActivity.activityData;
  const raw = { items: [...items, items[0]], showAnswerList: false };
  const exercise = readExercise(name.templateCode, raw, true);
  assert.ok(exercise);
  assert.deepEqual(exercise.prompt, {
    kind: "name",
    items: raw.items.map(({ image }, i) => ({ itemID: "i" + (i + 1), image })),
    options: [],
  });
  assert.equal(responses(exercise.prompt, exercise.key.slice(1)), null);
  assert.equal(readExercise(name.templateCode, { ...raw, items: [] }, true), null);
  assert.equal(
    readExercise(
      name.templateCode,
      { ...raw, items: [{ image: "https://example.invalid/img", name: "cat" }] },
      true,
    ),
    null,
  );
  assert.deepEqual(readExercise(name.templateCode, exercise), exercise);
});

test("Sort Items uses exact basket IDs and distinct IDs for duplicate values", () => {
  const { box, baskets } = sort.sampleActivity.activityData;
  const raw = { box: [box[0], { ...box[0], basket: baskets[1].basket }], baskets };
  const exercise = readExercise(sort.templateCode, raw, true);
  assert.ok(exercise);
  assert.deepEqual(exercise.key, [
    { itemID: "i1", value: "t1" },
    { itemID: "i2", value: "t2" },
  ]);
  assert.equal(responses(exercise.prompt, [exercise.key[0], { itemID: "i2", value: "T2" }]), null);
  assert.equal(readExercise(sort.templateCode, { ...raw, baskets: baskets.slice(1) }, true), null);
  assert.equal(
    readExercise(sort.templateCode, { ...raw, baskets: [...baskets, baskets[0]] }, true),
    null,
  );
  assert.equal(readExercise(sort.templateCode, exercise, true), null);
});

test("the submission envelope rejects client grades, snapshots and identities", () => {
  const valid = {
    activityID: randomUUID(),
    revision: 1,
    answers: [{ itemID: "b1", value: "fox" }],
  };
  assert.ok(submission.safeParse(valid).success);
  for (const extra of [
    { score: { baseScore: 100 } },
    { data: {} },
    { studentID: "other" },
    { revision: 0 },
    { revision: 1.5 },
    { revision: undefined },
    { answers: [] },
  ]) {
    assert.equal(submission.safeParse({ ...valid, ...extra }).success, false);
  }
});

test("Name Items masks solution filenames and orders optional choices independently", () => {
  const { items } = name.sampleActivity.activityData;
  const exercise = readExercise(name.templateCode, { items, showAnswerList: true }, true);
  assert.ok(exercise && exercise.prompt.kind === "name");
  const visible = pupilPrompt(exercise.prompt);
  assert.ok(visible.kind === "name");
  assert.deepEqual(visible.options, ["cat", "dog"]);
  assert.doesNotMatch(JSON.stringify(visible.items), /cat|dog|name/);
  const image = "https://example.invalid/old.jpg";
  const review = legacyReview(name.templateCode, {
    items: [{ image, name: "apple" }],
    showAnswerList: false,
    answers: ["pear"],
  });
  assert.ok(review?.activityData.kind === "name");
  assert.equal(review.activityData.items[0].image, image);
  assert.equal(review.answers[0].value, "pear");
});

test("snapshot readers reject unknown versions and incomplete feedback", () => {
  const exercise = fillWords.parse(passage);
  const activity = {
    ...fill.sampleActivity,
    isScored: true,
    revision: 3,
    activityData: exercise.prompt,
  };
  const snapshot = { activity, answers: exercise.key, feedback: { b1: true } };
  assert.equal(readSnapshot(snapshot), null);
  assert.equal(readExercise(fill.templateCode, { schemaVersion: 2, ...exercise }), null);
  const answers = exercise.key.slice(0, 3);
  assert.equal(
    evaluate(answers, [answers[0], answers[1], { ...answers[2], value: "wrong" }]).score.baseScore,
    67,
  );
});
