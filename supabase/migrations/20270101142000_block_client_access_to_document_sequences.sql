-- This table is consumed by SECURITY DEFINER numbering routines only.
-- Explicitly deny direct client reads and writes instead of relying on an empty policy set.
drop policy if exists "document sequences deny client access" on public.document_sequences;

create policy "document sequences deny client access"
on public.document_sequences
for all
to anon, authenticated
using (false)
with check (false);
