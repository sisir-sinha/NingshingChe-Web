-- Applied to production. Only editorially Published, unconverted reader articles are exposed.
create function public.published_reader_articles() returns table(id uuid,title text,content_title text,content text,thumbnail text,writer_name text,created_at timestamptz,reviewed_at timestamptz,category_title text,tags text[],is_feature boolean,is_slider boolean,is_special_article boolean,seo_description text) language sql stable security definer set search_path=pg_catalog,public as $$
select s.id,s.title,s.content_title,s.content,s.thumbnail,s.writer_name,s.created_at,s.reviewed_at,coalesce(c.title,''),s.tags,s.is_feature,s.is_slider,s.is_special_article,s.seo_description from public.submitted_blogs s left join public.categories c on c.id=s.category_id where s.status='Published' and s.converted_blog_id is null
$$;
revoke all on function public.published_reader_articles() from public;
grant execute on function public.published_reader_articles() to anon,authenticated;
notify pgrst,'reload schema';
