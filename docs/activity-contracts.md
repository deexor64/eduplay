# Activity templates and saved work

This is the proposed implementation guide for [R2](refactor-plan.md). The existing folder names, sample files and database fields below describe the current system. The versioned contracts are planned work.

## Existing template structure

Each directory in [src/templates](../src/templates) has a `meta.json` file, a `Create.tsx` editor and a `View.tsx` player. The folder name must match `templateCode`. Artwork lives under [public/templates](../public/templates) with the same code. The sync action expects a directory name shaped like `1-SortItems-tmpl`.

| Code and sample | Authored data today | Pupil state saved today |
| --- | --- | --- |
| [1-SortItems-tmpl](../src/templates/1-SortItems-tmpl/meta.json) | A box of items with intended baskets and a list of baskets | Remaining box and the items placed in each basket |
| [2-FillWords-tmpl](../src/templates/2-FillWords-tmpl/meta.json) | A paragraph containing `[[[word]]]` markers and word options | Paragraph, options and the `used` array of responses |
| [3-NameItems-tmpl](../src/templates/3-NameItems-tmpl/meta.json) | Image and name pairs with a `showAnswerList` option | Original items, answer list setting and typed answers |

The editor reports validation state, staged files and a finalizer to the shared creation layout. The player reports validation, score, summary and current data to the shared view layout. This couples presentation to scoring and repeats answer keys in the saved state.

## Proposed contract

Use a registry keyed by template code and schema version. Each entry declares a Zod schema for authored content, a parser for pupil answers, a function to produce the pupil prompt, a server scorer and a review reader. Keep grading logic independent of React and storage providers.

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
  "segments": ["The ", { "blankID": "b1" }, " jumps."],
  "options": ["cat", "fox"]
}
```

The pupil submits the selected response.

```json
{
  "activityID": "11111111-1111-4111-8111-111111111111",
  "revision": 3,
  "answers": [{ "blankID": "b1", "value": "fox" }]
}
```

The server checks eligibility, loads revision 3 and compares the response with the stored answer. The client never sets the mark. Use a neutral accessible name such as “Blank 1”.

## Scoring rules to test

- **Sort Items** — Require every item exactly once, with a valid basket ID. Match by stable IDs so duplicate words or pictures remain distinct.
- **Fill Words** — Require at least one blank and one response per blank. Preserve repeated words as distinct positions. Mark by position, independent of option order.
- **Name Items** — Require one answer per image ID. Keep the optional word bank independent of image order. Use accessible descriptions that do not disclose solutions.
- **All formats** — Retain the current 100-point scale. For a complete, nonempty attempt, round `100 × correct / total` once. Define whitespace and case handling in tests. A proposed default is to trim outside whitespace and compare case-insensitively. Reject incomplete submissions instead of scoring a smaller denominator.

## Compatibility and rollout

1. Capture synthetic fixtures for a fresh exercise and a completed review of each format. Include repeated words, external image references and an incorrect answer.
2. Treat unversioned payloads as legacy data. Normalize through a reader without rewriting stored JSON. Preserve `Progress.summery` at the database boundary and translate it to `summary` in application types. Existing samples use `isGraded` while activities use `isScored`.
3. Introduce the new reader before writing versioned records. Pilot Fill Words, then add image naming and sorting. Keep legacy scores as historical values with their original provenance.
4. If a revision cannot be recovered, display the stored result and explain any unavailable details. Never invent missing answers or silently grade against a different revision.
5. Run [V5–V7](verification.md) before enabling each format. If the new writer is disabled, keep a compatible reader for records already saved.
