-- Document numbers are assigned by internal database triggers.
-- Do not expose the SECURITY DEFINER sequence generator as a client RPC.
revoke all on function public.generate_document_number(uuid,text)
  from public, anon, authenticated;
