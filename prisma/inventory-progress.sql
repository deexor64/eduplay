-- Run in the target application schema before migration. Report aggregate counts only.
SELECT count(*) AS duplicate_pairs, coalesce(sum(attempts), 0) AS affected_records
FROM (
  SELECT count(*) AS attempts FROM "Progress"
  GROUP BY "progressFor", "progressOf" HAVING count(*) > 1
) AS duplicates;
