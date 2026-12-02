-- Applied to production: public profiles are opt-in, with only these fields public.
alter table public.profiles add column public_profile_enabled boolean not null default false;
create function public.public_reader_profiles()
returns table(id uuid, name text, avatar_url text, designation text, about text)
language sql stable security definer set search_path=pg_catalog,public as $$
  select p.id, coalesce(p.name,''), coalesce(p.avatar_url,''), coalesce(p.designation,''), coalesce(p.about,'')
  from public.profiles p where p.public_profile_enabled = true
$$;
revoke all on function public.public_reader_profiles() from public;
grant execute on function public.public_reader_profiles() to anon,authenticated;
notify pgrst,'reload schema';
