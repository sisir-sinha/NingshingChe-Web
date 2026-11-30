-- Applied to the Ningshing Che project. This narrow public RPC exposes only
-- published comment text and the author's public display fields, not profiles.
create function public.public_article_comments(p_blog_id uuid)
returns table(id uuid, name text, avatar_url text, designation text, content text, created_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public as $$
  select c.id, coalesce(nullif(btrim(p.name), ''), c.name),
         coalesce(nullif(btrim(p.avatar_url), ''), c.avatar_url, ''),
         coalesce(p.designation, ''), c.content, c.created_at
  from public.comments c left join public.profiles p on p.id = c.user_id
  where c.blog_id = p_blog_id and c.status = 'Publish'
  order by c.created_at asc, c.id asc
$$;
revoke all on function public.public_article_comments(uuid) from public;
grant execute on function public.public_article_comments(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
