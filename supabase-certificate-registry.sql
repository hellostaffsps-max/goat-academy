-- Goat Journey Academy standalone certificate registry. Apply only to the
-- explicitly approved Academy certificate database, never Goat Journey Lab.
begin;
create table if not exists public.gja_certificate_registry (
  token text primary key check (token ~ '^[a-f0-9]{32}$'),
  number text not null unique check (number ~ '^GJA-[0-9]{3,9}$'),
  name text not null check (char_length(name) between 2 and 70),
  hours numeric not null check (hours > 0 and hours <= 10000),
  issued_date date not null,
  status text not null check (status in ('valid','review','revoked')),
  honor boolean not null default false,
  downloadable boolean not null default false,
  pdf_base64 text,
  revision integer not null default 1 check (revision >= 1),
  updated_at timestamptz not null default clock_timestamp(),
  check ((downloadable and pdf_base64 is not null and char_length(pdf_base64) <= 1400000 and pdf_base64 like 'JVBERi0%') or (not downloadable and pdf_base64 is null))
);
alter table public.gja_certificate_registry enable row level security;
revoke all on public.gja_certificate_registry from public, anon, authenticated;
grant select, insert, update on public.gja_certificate_registry to service_role;
create index if not exists gja_certificate_honor_idx on public.gja_certificate_registry (issued_date desc, number) where honor and status='valid';

-- One atomic, revision-checked write. Only service_role can call it; invoker, not definer.
-- A stale backup cannot resurrect a revoked record or re-publish withdrawn consent.
create or replace function public.gja_publish_certificate(payload jsonb, expected_revision integer)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare
 old public.gja_certificate_registry%rowtype;
 n public.gja_certificate_registry%rowtype;
begin
 if expected_revision is null or expected_revision < 0 then
   return jsonb_build_object('error','invalid_revision');
 end if;
 n.token := payload->>'token'; n.number := payload->>'number'; n.name := payload->>'name';
 n.hours := (payload->>'hours')::numeric; n.issued_date := (payload->>'date')::date;
 n.status := payload->>'status'; n.honor := (payload->>'honor')::boolean;
 n.downloadable := (payload->>'downloadable')::boolean;
 n.pdf_base64 := case when n.downloadable then payload->>'pdf' else null end;
 select * into old from public.gja_certificate_registry c where c.token=n.token for update;
 if not found then
   if expected_revision<>0 then return jsonb_build_object('error','conflict'); end if;
   begin
    insert into public.gja_certificate_registry(token,number,name,hours,issued_date,status,honor,downloadable,pdf_base64)
    values(n.token,n.number,n.name,n.hours,n.issued_date,n.status,n.honor,n.downloadable,n.pdf_base64)
    returning * into old;
   exception when unique_violation then
    return jsonb_build_object('error','duplicate_serial_or_token');
   end;
 else
   if (old.number,old.name,old.hours,old.issued_date) is distinct from (n.number,n.name,n.hours,n.issued_date) then
     return jsonb_build_object('error','immutable_identity');
   end if;
   if old.status='revoked' and n.status<>'revoked' then
     return jsonb_build_object('error','already_revoked');
   end if;
   -- Idempotent retry can retrieve current revision, but stale differing requests fail.
   if (old.status,old.honor,old.downloadable,old.pdf_base64) is distinct from (n.status,n.honor,n.downloadable,n.pdf_base64) then
     if old.revision<>expected_revision then
       return jsonb_build_object('error','conflict','revision',old.revision);
     end if;
     update public.gja_certificate_registry c
        set status=n.status, honor=n.honor, downloadable=n.downloadable, pdf_base64=n.pdf_base64,
            revision=c.revision+1, updated_at=clock_timestamp()
      where c.token=n.token returning * into old;
   end if;
 end if;
 return jsonb_build_object('status',old.status,'honor',old.honor,'downloadable',old.downloadable,'revision',old.revision,'updatedAt',old.updated_at);
end $$;
revoke all on function public.gja_publish_certificate(jsonb,integer) from public, anon, authenticated;
grant execute on function public.gja_publish_certificate(jsonb,integer) to service_role;
commit;
