-- One-time bridge for the six synthetic R0 fixtures only.
-- Fresh installations run 0_init directly. Existing school data needs R4 mapping.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF current_schema() <> 'eduplay_dev'
     OR has_schema_privilege('anon', current_schema(), 'USAGE')
     OR has_schema_privilege('authenticated', current_schema(), 'USAGE')
     OR (SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL) <> 6
     OR (SELECT count(*) FROM "User") <> 6
     OR (SELECT count(*) FROM pg_tables WHERE schemaname = current_schema() AND rowsecurity) <> 8
     OR EXISTS (SELECT 1 FROM "Activity")
     OR EXISTS (SELECT 1 FROM "Progress") THEN
    RAISE EXCEPTION 'Expected a private R0 development schema';
  END IF;
END $$;

ALTER TABLE "User" ADD COLUMN "authId" UUID;
CREATE UNIQUE INDEX "User_authId_key" ON "User"("authId");

DO $$
DECLARE
  mapped integer;
BEGIN
  UPDATE "User" AS account
  SET "authId" = identity.id
  FROM auth.users AS identity
  WHERE identity.id::text = account."userID"
    AND identity.email = account.email
    AND identity.raw_app_meta_data->>'fixture' = 'eduplay-r0';
  GET DIAGNOSTICS mapped = ROW_COUNT;
  IF mapped <> 6 THEN
    RAISE EXCEPTION 'Incomplete fixture mapping';
  END IF;
END $$;
COMMIT;
