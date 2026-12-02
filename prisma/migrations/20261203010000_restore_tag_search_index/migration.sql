-- The redirects migration dropped this index because it wasn't declared in schema.prisma (it is now).
-- IF NOT EXISTS: a database that never lost it (or re-created it by hand) is left as it is.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "tag_search_text_trgm_idx" ON "tag" USING GIN ("search_text" gin_trgm_ops);
