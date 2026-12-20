# Activity templates and saved work

This guide describes [R2](refactor-plan.md) and the unversioned payloads still supported by its readers.

## Existing template structure

Each directory in [src/templates](../src/templates) has a `meta.json` file, a `Create.tsx` editor and a `View.tsx` player. The folder name must match `templateCode`. Artwork lives under [public/templates](../public/templates) with the same code. The sync action expects a directory name shaped like `1-SortItems-tmpl`.

| Code and sample | Editor and legacy activity data | Legacy pupil state |
| --- | --- | --- |
| [1-SortItems-tmpl](../src/templates/1-SortItems-tmpl/meta.json) | A box of items with intended baskets and a list of baskets | Remaining box and the items placed in each basket |
| [2-FillWords-tmpl](../src/templates/2-FillWords-tmpl/meta.json) | A paragraph containing `[[[word]]]` markers and word options | Paragraph, options and the `used` array of responses |
| [3-NameItems-tmpl](../src/templates/3-NameItems-tmpl/meta.json) | Image and name pairs with a `showAnswerList` option | Original items, answer list setting and typed answers |

The editor reports validation state, staged files and a finalizer to the shared creation layout. The player sends item responses to the shared layout. Only a scored pupil session posts them to the server. Samples, previews and practice use a separate local key for feedback.

## Version 1

The [registry](../src/services/assessment/contracts.ts) selects the editor schema by template code. New activities store `schemaVersion: 1`, a normalized prompt and a separate key in `Activity.activityData`. Existing activities receive deterministic IDs when read. IDs are stable within a revision. Blanks use `b1`, pictures and sortable items use `i1`, and basket targets use `t1`, continuing in sequence. For sorting, the response value is the exact basket ID. Word banks are sorted independently of the key. Scored picture references resolve through authorized media reads.

| Boundary | Minimum information | Rules |
| --- | --- | --- |
| Authored content | Template code, schema version, content revision, stable item IDs, instructions, media references, solution | Validate author input on the server. Keep the solution server-side for scored activities. |
| Pupil prompt | Activity ID, revision, visible text, item IDs and allowed choices | Send only what is needed to work on the exercise. Omit correct mappings, embedded solutions and answer-bearing labels. |
| Submission | Activity ID, revision and answers keyed by item ID | Derive pupil identity from the session. Resolve format and scoring rules from the stored activity. Reject unknown, missing or repeated IDs and stale revisions. |
| Saved result | Pupil and activity IDs, revision, schema version, submitted answers, immutable review data, score and submission time | Calculate once on the server. Use a transaction and a unique constraint for the agreed attempt policy. Return the stored outcome on an identical retry. |
| Review | Original prompt, submitted answers, feedback and saved grade | Scope reads to the owner. Use the saved revision so future edits cannot silently change an earlier result. |

A **schema version** identifies how to read a payload. A **content revision** identifies the particular exercise the pupil saw. Editing the passage changes its revision even if its JSON format stays the same.

### Example for Fill Words

A teacher writes “The [[[fox]]] jumps.” and adds “cat” as an extra choice. A scored pupil prompt could contain the following data.

```json
{
  "activityID": "11111111-1111-4111-8111-111111111111",
  "revision": 3,
  "activityData": {
    "kind": "fill",
    "segments": ["The ", { "itemID": "b1" }, " jumps."],
    "options": ["cat", "fox"]
  }
}
```

The pupil submits the selected response.

```json
{
  "activityID": "11111111-1111-4111-8111-111111111111",
  "revision": 3,
  "answers": [{ "itemID": "b1", "value": "fox" }]
}
```

The server checks eligibility, loads revision 3 and compares the response with the stored answer. The client never sets the mark. Use a neutral accessible name such as “Blank 1”.

## Scoring rules

- **Sort Items** — Require every item exactly once, with a valid basket ID. Match by stable IDs so duplicate words or pictures remain distinct.
- **Fill Words** — Require at least one blank and one response per blank. Preserve repeated words as distinct positions. Mark by position, independent of option order.
- **Name Items** — Require one answer per image ID. Keep the optional word bank independent of image order. Use accessible descriptions that do not disclose solutions.
- **All formats** — Retain the current 100-point scale. For a complete, nonempty attempt, round `100 × correct / total` once. The [scorer](../src/services/assessment/answers.ts) trims outside whitespace and compares typed answers case-insensitively. It preserves the submitted spelling and spaces in reviews. Reject incomplete submissions instead of scoring a smaller denominator.

## Compatibility and rollout

The [submission validator](../src/validators/progress/createProgressValidator.ts) accepts only the three fields shown above. An identical answer set in any order returns the original progress ID, grade and feedback. Changed responses, existing historical work or a stale revision return a conflict. A failed save leaves the form open for retry.

The [review reader](../src/services/assessment/review.ts) uses the server-controlled `Progress.schemaVersion` column. Version 1 stores the original metadata and prompt, revision, responses and item feedback in `Progress.data`. The grade, summary and timestamp live on the same row. The database spelling `summery` becomes `summary` in the API.

A null version identifies historical pupil JSON. The reader reconstructs display state from that JSON, uses the linked lesson for legacy headings and preserves the original grade without generating new feedback. If details cannot be recovered the pupil still sees the stored result and an explanation. Reviews have no reset or submit control. Samples using `isGraded` always open unscored.

Follow the [assessment upgrade](supabase-migration.md#assessment-upgrade) and run [V5–V7](verification.md) for each format. Keep a compatible reader for versioned records if writes are paused.
