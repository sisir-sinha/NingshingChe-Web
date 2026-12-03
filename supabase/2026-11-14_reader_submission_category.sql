-- Applied to production; category is optional for existing submissions.
alter table public.submitted_blogs add column category_id uuid references public.categories(id) on delete set null;
notify pgrst, 'reload schema';
