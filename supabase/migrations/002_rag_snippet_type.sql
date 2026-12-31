-- Allow code snippets in the RAG index (chatbot coverage: profile, blog,
-- project, course, snippet). Apply in the Supabase SQL editor for the
-- project that holds `documents`; until then snippet ingest fails the
-- CHECK constraint from 001_rag_schema.sql and is reported per-item in
-- the admin batch ingest (other types keep working).
ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_type_check;
ALTER TABLE documents ADD CONSTRAINT documents_type_check
  CHECK (type IN ('resume', 'blog', 'project', 'course', 'profile', 'general', 'snippet'));

-- Replace-per-source ingest deletes by (type, source_id); index that pair.
CREATE INDEX IF NOT EXISTS documents_type_source_idx
  ON documents (type, source_id);
