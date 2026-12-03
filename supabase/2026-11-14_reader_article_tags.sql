-- Applied to production. Tags on reader-submitted articles are optional.
alter table public.submitted_blogs add column tags text[] not null default '{}'::text[];
notify pgrst, 'reload schema';
