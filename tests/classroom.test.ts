import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { prisma } from "@/lib/prisma";
import activities from "@/services/activities/activitiesService";
import progress from "@/services/progress/progressService";
import review from "@/services/progress/getProgressService";
import sample from "@/services/templates/sample/sampleActivityService";
import sort from "@/templates/1-SortItems-tmpl/meta.json";
import fill from "@/templates/2-FillWords-tmpl/meta.json";
import name from "@/templates/3-NameItems-tmpl/meta.json";

// Prisma delegates are proxies without method descriptors for mock.method().
function stub<T extends object>(
  t: TestContext,
  delegate: T,
  key: keyof T,
  implementation: (...args: never[]) => unknown,
) {
  const original = delegate[key];
  Reflect.set(delegate, key, implementation);
  t.after(() => {
    Reflect.set(delegate, key, original);
  });
}

const userPermissions = {
  uid: "fixture-user",
  userType: "STUDENT",
  studentID: "fixture-pupil",
  grade: 2,
};
const student = { studentID: "fixture-pupil", grade: 2 };
const fixtures = [
  {
    template: sort,
    answers: {
      box: [],
      baskets: sort.sampleActivity.activityData.baskets.map(({ basket }) => ({
        basket,
        items: sort.sampleActivity.activityData.box.filter((item) => item.basket === basket),
      })),
    },
  },
  {
    template: fill,
    answers: {
      ...fill.sampleActivity.activityData,
      used: ["dog", "fox", "dog", "slow", "forest"],
    },
  },
  {
    template: name,
    answers: {
      ...name.sampleActivity.activityData,
      answers: ["dog", "horse"],
    },
  },
];

for (const { template, answers } of fixtures) {
  test(`${template.title} returns its template sample`, async (t) => {
    const { templateCode, sampleActivity } = template;
    stub(t, prisma.template, "findUnique", ({ where }: { where: { templateCode: string } }) => {
      assert.equal(where.templateCode, templateCode);
      return { sampleActivity };
    });
    const result = await sample({ templateCode });
    assert.ok(result.status);
    assert.equal(result.data.sampleActivity.isScored, false);
    assert.ok(result.data.sampleActivity.practiceKey.length);
    assert.equal(result.data.sampleActivity.templateCode, templateCode);
  });

  test(`${template.title} restores saved answers and preserves the historical score`, async (t) => {
    const score = { baseScore: 50, maxScore: 100, summery: "Original result" };
    const activity = { templateCode: template.templateCode, title: "Fixture" };
    stub(t, prisma.progress, "findUnique", () => ({ ...score, activity, data: answers }));
    const result = await review({ progressID: "fixture-review", userPermissions });
    assert.ok(result.status && "activity" in result.data);
    assert.deepEqual(result.data.score, { baseScore: 50, maxScore: 100, summary: score.summery });
    assert.equal(result.data.legacy, true);
    assert.equal(result.data.activity.templateCode, template.templateCode);
    const values = result.data.answers.map((entry) => entry.value);
    if ("used" in answers) assert.deepEqual(values, answers.used);
    else if ("answers" in answers) assert.deepEqual(values, answers.answers);
    else assert.deepEqual(values, ["t1", "t1", "t2", "t2"]);
  });
}

test("missing review returns an explicit failure", async (t) => {
  stub(t, prisma.progress, "findUnique", () => null);
  assert.equal((await review({ progressID: "missing", userPermissions })).status, false);
});

test("empty dashboard has finite totals", async (t) => {
  stub(t, prisma.student, "findUnique", () => student);
  stub(t, prisma.progress, "findMany", () => []);
  const { data } = await progress({ userPermissions });
  assert.equal(data.averageScore, 0);
  assert.equal(data.totalCompleted, 0);
  assert.deepEqual(data.recent, []);
});

// Node executes TODO tests. Keep the intended assertions visible until R3.
test("V8 completion filtering precedes pagination and counting", { todo: "R3.1" }, async (t) => {
  const rows = ["A", "B", "C"].map((activityID) => ({ activityID, createdAt: new Date(0) }));
  const completed = { progressOf: "C", progressID: "review-C" };
  stub(t, prisma.student, "findUnique", () => student);
  stub(t, prisma.progress, "findMany", () => [completed]);
  type Filter = { progress?: { some?: unknown; none?: unknown } };
  function matching(where: Filter) {
    if (where.progress?.some) return rows.slice(2);
    if (where.progress?.none) return rows.slice(0, 2);
    return rows;
  }
  stub(
    t,
    prisma.activity,
    "findMany",
    ({ where, skip, take }: { where: Filter; skip: number; take: number }) =>
      matching(where).slice(skip, skip + take),
  );
  stub(t, prisma.activity, "count", ({ where }: { where: Filter }) => matching(where).length);
  const { data } = await activities({ userPermissions, page: 1, limit: 2, completed: "Completed" });
  assert.deepEqual(
    { ids: data.activities.map((a: { activityID: string }) => a.activityID), total: data.total },
    { ids: ["C"], total: 1 },
  );
});

test("V9 recent work uses submission time", { todo: "R3.2" }, async (t) => {
  stub(t, prisma.student, "findUnique", () => student);
  const attempt = (title: string, submission: number, edited: number) => ({
    createdAt: new Date(submission),
    baseScore: 75,
    maxScore: 100,
    activity: { title, subject: "ENGLISH", updatedAt: new Date(edited) },
  });
  stub(t, prisma.progress, "findMany", () => [attempt("A", 1, 3), attempt("B", 2, 0)]);
  const { data } = await progress({ userPermissions });
  assert.equal(data.recent[0].title, "B");
});

test("unrecoverable reviews still show the original grade without invented answers", async (t) => {
  stub(t, prisma.progress, "findUnique", () => ({
    schemaVersion: 99,
    activity: { templateCode: fill.templateCode },
    data: {},
    baseScore: 13,
    maxScore: 20,
    summery: "Recorded",
  }));
  const result = await review({ progressID: "unavailable", userPermissions });
  assert.ok(result.status);
  assert.deepEqual(result.data.score, { baseScore: 13, maxScore: 20, summary: "Recorded" });
  assert.ok(!("activity" in result.data));
});
