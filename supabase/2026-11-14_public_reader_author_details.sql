-- Applied to production: public author details only when the reader opted in.
-- Ambiguous bylines belonging to multiple accounts have no profile details.
create function public.public_reader_author_details() returns table(writer_name text,designation text,about text,avatar_url text)
language sql stable security definer set search_path=pg_catalog,public as $$
with authors as (
 select btrim(s.writer_name) as writer_name, min(s.user_id::text)::uuid as author_id
 from public.submitted_blogs s where s.status='Published' and s.converted_blog_id is null
 and nullif(btrim(s.writer_name),'') is not null group by btrim(s.writer_name)
 having count(distinct s.user_id)=1 and count(*) filter (where s.user_id is null)=0
)
select a.writer_name,coalesce(p.designation,''),coalesce(p.about,''),coalesce(p.avatar_url,'')
from authors a join public.profiles p on p.id=a.author_id and p.public_profile_enabled=true
$$;
revoke all on function public.public_reader_author_details() from public;
grant execute on function public.public_reader_author_details() to anon,authenticated;
notify pgrst,'reload schema';
