BEGIN;
-- Quiesce old writers before checking. Never choose a historical winner here.
LOCK TABLE "Progress" IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Progress"
    GROUP BY "progressFor", "progressOf" HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate progress pairs. Stop for an explicit retention decision.';
  END IF;
END $$;

CREATE UNIQUE INDEX "Progress_progressFor_progressOf_key" ON "Progress" ("progressFor", "progressOf");
-- NULL distinguishes untrusted legacy JSON from server-created snapshots.
ALTER TABLE "Progress" ADD COLUMN "schemaVersion" INTEGER;
ALTER TABLE "Activity" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1;

-- Cover direct edits as well as future editor saves. Publication has its own check.
CREATE FUNCTION advance_activity_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.revision := OLD.revision;
  IF (NEW."activityData", NEW."templateCode", NEW.title, NEW.section, NEW.instructions,
      NEW.grade, NEW.difficulty, NEW.subject, NEW."isScored")
     IS DISTINCT FROM
     (OLD."activityData", OLD."templateCode", OLD.title, OLD.section, OLD.instructions,
      OLD.grade, OLD.difficulty, OLD.subject, OLD."isScored") THEN
    NEW.revision := OLD.revision + 1;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER activity_revision BEFORE UPDATE ON "Activity"
FOR EACH ROW EXECUTE FUNCTION advance_activity_revision();
COMMIT;
