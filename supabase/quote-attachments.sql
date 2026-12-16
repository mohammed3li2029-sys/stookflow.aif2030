create or replace function public.save_quote_attachments(quote_id text, attachments jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if attachments is null or jsonb_typeof(attachments) <> 'array' then
    raise exception 'Attachments must be an array';
  end if;
  update public.quotations
  set data = jsonb_set(data, '{attachments}', attachments, true)
  where id = quote_id
  returning data into saved;
  if saved is null then
    raise exception 'Quotation unavailable or access denied' using errcode = '42501';
  end if;
  return saved;
end;
$$;
revoke all on function public.save_quote_attachments(text,jsonb) from public,anon;
grant execute on function public.save_quote_attachments(text,jsonb) to authenticated;
