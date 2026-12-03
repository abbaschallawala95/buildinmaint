-- New buildings start on the OneCircle theme. Existing rows keep whatever theme they have.
ALTER TABLE "settings" ALTER COLUMN "theme" SET DEFAULT 'onecircle';
