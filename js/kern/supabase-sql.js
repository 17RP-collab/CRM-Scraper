/* Einrichtung der eigenen Supabase-Datenbank. Der Text wird einmal im SQL-Editor ausgeführt, noch einmal ausführen schadet nicht.
 * Die Tabellen liegen in einem eigenen Bereich, den die Datenschnittstelle nicht zeigt. Zugriff geht nur über die Funktionen unten, und jede prüft zuerst, wer fragt.
 * Inhalte kommen schon verschlüsselt an. Supabase sieht nur, wie viele Einträge es gibt und wann sie sich geändert haben. */
export const SQL_STAND = 1;
export const SQL = `-- CRM Scraper: Cloud-Datenbank einrichten (Stand ${SQL_STAND})
create schema if not exists crm;
revoke all on schema crm from public, anon;
grant usage on schema crm to authenticated;

-- Wer die Datenbank einrichtet, ist Inhaber. Nur er darf Bereiche anlegen.
create table if not exists crm.inhaber (eins boolean primary key default true check (eins), uid uuid not null);
create table if not exists crm.raeume (id uuid primary key default gen_random_uuid(), art text not null check (art in ('ich', 'projekt')), probe text not null check (length(probe) <= 500), besitzer uuid not null, seq bigint not null default 0, angelegt timestamptz not null default now());
create unique index if not exists raeume_ich on crm.raeume (besitzer) where art = 'ich';
create table if not exists crm.mitglieder (raum uuid not null references crm.raeume (id) on delete cascade, uid uuid not null, rolle text not null check (rolle in ('besitzer', 'bearbeiten', 'lesen')), seit timestamptz not null default now(), primary key (raum, uid));
create table if not exists crm.einladungen (hash text primary key check (length(hash) = 64), raum uuid not null references crm.raeume (id) on delete cascade, rolle text not null check (rolle in ('bearbeiten', 'lesen')), bis timestamptz not null);
create table if not exists crm.datensaetze (raum uuid not null references crm.raeume (id) on delete cascade, id text not null check (length(id) <= 100), u bigint not null, inhalt text not null check (length(inhalt) <= 3000000), seq bigint not null, primary key (raum, id));
create index if not exists datensaetze_seq on crm.datensaetze (raum, seq);

-- Zeilenregeln: Ohne eigene Regel kommt niemand direkt an eine Tabelle
alter table crm.inhaber enable row level security;
alter table crm.raeume enable row level security;
alter table crm.mitglieder enable row level security;
alter table crm.einladungen enable row level security;
alter table crm.datensaetze enable row level security;
revoke all on all tables in schema crm from public, anon, authenticated;

create or replace function crm.rolle(p_raum uuid) returns text language sql stable security definer set search_path = '' as $$ select m.rolle from crm.mitglieder m where m.raum = p_raum and m.uid = (select auth.uid()) $$;
-- Für die Dateien: Der erste Ordner im Pfad ist der Bereich
create or replace function crm.darf(p_ordner text, p_schreiben boolean) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare r text; begin
  if p_ordner is null or p_ordner !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  r := crm.rolle(p_ordner::uuid); return r is not null and (not p_schreiben or r in ('besitzer', 'bearbeiten'));
end $$;
create or replace function crm.muss(p_raum uuid, p_rollen text[]) returns void language plpgsql stable security definer set search_path = '' as $$
begin if coalesce(crm.rolle(p_raum), '') <> all (p_rollen) then raise exception 'kein_zugriff' using errcode = '42501'; end if; end $$;

-- Anmelden: Der erste Nutzer wird Inhaber. Zurück kommen nur die eigenen Bereiche.
create or replace function public.crm_start() returns jsonb language plpgsql security definer set search_path = '' as $$
declare ich uuid := auth.uid(); begin
  if ich is null then raise exception 'nicht_angemeldet' using errcode = '42501'; end if;
  insert into crm.inhaber (uid) values (ich) on conflict do nothing;
  return jsonb_build_object('stand', ${SQL_STAND}, 'uid', ich, 'inhaber', exists (select 1 from crm.inhaber i where i.uid = ich), 'raeume', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'art', r.art, 'rolle', m.rolle, 'seq', r.seq, 'probe', r.probe)) from crm.mitglieder m join crm.raeume r on r.id = m.raum where m.uid = ich), '[]'::jsonb));
end $$;
create or replace function public.crm_raum(p_art text, p_probe text) returns uuid language plpgsql security definer set search_path = '' as $$
declare ich uuid := auth.uid(); neu uuid; begin
  if ich is null or not exists (select 1 from crm.inhaber i where i.uid = ich) then raise exception 'nur_inhaber' using errcode = '42501'; end if;
  if p_art = 'ich' then select r.id into neu from crm.raeume r where r.besitzer = ich and r.art = 'ich'; if neu is not null then return neu; end if; end if;
  insert into crm.raeume (art, probe, besitzer) values (p_art, p_probe, ich) returning id into neu;
  insert into crm.mitglieder (raum, uid, rolle) values (neu, ich, 'besitzer'); return neu;
end $$;
create or replace function public.crm_lesen(p_raum uuid, p_ab bigint, p_anzahl integer default 500) returns table (u bigint, inhalt text, seq bigint) language plpgsql stable security definer set search_path = '' as $$
begin perform crm.muss(p_raum, array['besitzer', 'bearbeiten', 'lesen']); return query select d.u, d.inhalt, d.seq from crm.datensaetze d where d.raum = p_raum and d.seq > p_ab order by d.seq limit least(greatest(p_anzahl, 1), 500); end $$;
-- Schreiben: Nur ein neuerer Stand ersetzt einen alten. Die Sperre auf dem Bereich hält die Reihenfolge sauber.
create or replace function public.crm_schreiben(p_raum uuid, p_saetze jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s bigint; von bigint; x jsonb; begin
  perform crm.muss(p_raum, array['besitzer', 'bearbeiten']); if jsonb_typeof(p_saetze) <> 'array' or jsonb_array_length(p_saetze) > 500 then raise exception 'zu_viel' using errcode = '22023'; end if;
  select r.seq into s from crm.raeume r where r.id = p_raum for update; von := s;
  for x in select * from jsonb_array_elements(p_saetze) loop
    s := s + 1; insert into crm.datensaetze as d (raum, id, u, inhalt, seq) values (p_raum, x ->> 'id', (x ->> 'u')::bigint, x ->> 'inhalt', s)
      on conflict (raum, id) do update set u = excluded.u, inhalt = excluded.inhalt, seq = excluded.seq where excluded.u > d.u;
  end loop;
  update crm.raeume r set seq = s where r.id = p_raum; return jsonb_build_object('von', von, 'bis', s);
end $$;
-- Einladen: Gespeichert wird nur eine Prüfsumme des Codes. Er gilt sieben Tage und genau einmal.
create or replace function public.crm_einladen(p_raum uuid, p_hash text, p_rolle text) returns void language plpgsql security definer set search_path = '' as $$
begin perform crm.muss(p_raum, array['besitzer']); if not exists (select 1 from crm.raeume r where r.id = p_raum and r.art = 'projekt') then raise exception 'kein_projekt' using errcode = '42501'; end if; delete from crm.einladungen e where e.bis < now(); insert into crm.einladungen (hash, raum, rolle, bis) values (p_hash, p_raum, p_rolle, now() + interval '7 days'); end $$;
create or replace function public.crm_beitreten(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare ich uuid := auth.uid(); e crm.einladungen; begin
  if ich is null then raise exception 'nicht_angemeldet' using errcode = '42501'; end if;
  delete from crm.einladungen x where x.hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex') and x.bis > now() returning * into e; if e.raum is null then raise exception 'einladung_ungueltig' using errcode = 'P0002'; end if;
  insert into crm.mitglieder (raum, uid, rolle) values (e.raum, ich, e.rolle) on conflict do nothing; return jsonb_build_object('raum', e.raum, 'rolle', crm.rolle(e.raum));
end $$;
create or replace function public.crm_mitglieder(p_raum uuid) returns table (uid uuid, rolle text, ich boolean) language plpgsql stable security definer set search_path = '' as $$
begin perform crm.muss(p_raum, array['besitzer', 'bearbeiten', 'lesen']); return query select m.uid, m.rolle, m.uid = auth.uid() from crm.mitglieder m where m.raum = p_raum order by m.seit; end $$;
-- Der Besitzer kann andere entfernen, alle anderen nur sich selbst
create or replace function public.crm_entfernen(p_raum uuid, p_uid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin if p_uid is distinct from auth.uid() then perform crm.muss(p_raum, array['besitzer']); else perform crm.muss(p_raum, array['bearbeiten', 'lesen']); end if; delete from crm.mitglieder m where m.raum = p_raum and m.uid = p_uid and m.rolle <> 'besitzer'; end $$;
create or replace function public.crm_raum_weg(p_raum uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform crm.muss(p_raum, array['besitzer']); delete from crm.raeume r where r.id = p_raum; end $$;

revoke execute on all functions in schema crm from public, anon, authenticated;
grant execute on function crm.rolle(uuid), crm.darf(text, boolean) to authenticated;
revoke execute on function public.crm_start(), public.crm_raum(text, text), public.crm_lesen(uuid, bigint, integer), public.crm_schreiben(uuid, jsonb), public.crm_einladen(uuid, text, text), public.crm_beitreten(text), public.crm_mitglieder(uuid), public.crm_entfernen(uuid, uuid), public.crm_raum_weg(uuid) from public, anon;
grant execute on function public.crm_start(), public.crm_raum(text, text), public.crm_lesen(uuid, bigint, integer), public.crm_schreiben(uuid, jsonb), public.crm_einladen(uuid, text, text), public.crm_beitreten(text), public.crm_mitglieder(uuid), public.crm_entfernen(uuid, uuid), public.crm_raum_weg(uuid) to authenticated;

-- Dateien: ein privater Ordner, jeder Bereich hat darin seinen eigenen
insert into storage.buckets (id, name, public) values ('crm', 'crm', false) on conflict (id) do update set public = false;
drop policy if exists "crm lesen" on storage.objects;
drop policy if exists "crm schreiben" on storage.objects;
drop policy if exists "crm ersetzen" on storage.objects;
drop policy if exists "crm loeschen" on storage.objects;
create policy "crm lesen" on storage.objects for select to authenticated using (bucket_id = 'crm' and crm.darf((storage.foldername(name))[1], false));
create policy "crm schreiben" on storage.objects for insert to authenticated with check (bucket_id = 'crm' and crm.darf((storage.foldername(name))[1], true));
create policy "crm ersetzen" on storage.objects for update to authenticated using (bucket_id = 'crm' and crm.darf((storage.foldername(name))[1], true)) with check (bucket_id = 'crm' and crm.darf((storage.foldername(name))[1], true));
create policy "crm loeschen" on storage.objects for delete to authenticated using (bucket_id = 'crm' and crm.darf((storage.foldername(name))[1], true));
notify pgrst, 'reload schema';
`;
