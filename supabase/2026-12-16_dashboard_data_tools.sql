-- ---------------------------------------------------------------------------
-- Dashboard data console: exact-match filters, and writes in batches.
--
-- Two things the Database page could not do with the functions from
-- 2026-12-16_dashboard_database_console.sql:
--
--   1. Follow a foreign key. Clicking author_id = 6f2c… has to ask "which
--      profiles row is that?", and `dashboard_db_rows(p_search text)` cannot
--      answer it: the search only walks the text/varchar columns, and a uuid or
--      integer key is neither. `p_filters` is an exact match per column, cast on
--      both sides so `6` finds an integer 6 and `true` finds a boolean true.
--
--   2. Write more than one row without one round trip per row. Selecting 40
--      rows and deleting them meant 40 requests from the browser, each of which
--      could half-succeed and leave the operator counting. `dashboard_rows_write`
--      takes the batch and reports per row, so one bad row fails alone instead
--      of taking the batch with it.
--
-- Both keep the same guarantees as the single-row path: the permission gate,
-- the base-table allow-list, the key check, the refusal of the auth tables, and
-- one audit record per row written.
--
-- Apply with:  supabase db push   (or paste into the SQL editor)
-- ---------------------------------------------------------------------------

begin;

-- Changing a function's arguments changes its identity, so the old signature is
-- dropped rather than shadowed: an overload would leave PostgREST guessing
-- which of the two to call.
drop function if exists public.dashboard_table_rows(text, integer, integer, text, text, text);
drop function if exists public.dashboard_db_rows(text, integer, integer, text, text, text);

-- ---------------------------------------------------------------------------
-- 1. Reading a table, now with exact-match filters
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_db_rows(
  p_table text,
  p_limit integer default 50,
  p_offset integer default 0,
  p_search text default '',
  p_order text default '',
  p_dir text default 'asc',
  p_filters jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_oid oid;
  v_columns jsonb;
  v_pk text[];
  v_all text[];
  v_text text[];
  v_where text := '';
  v_filter text := '';
  v_order text;
  v_rows jsonb := '[]'::jsonb;
  v_total bigint := 0;
  v_term text := btrim(coalesce(p_search, ''));
  v_filters jsonb := coalesce(p_filters, '{}'::jsonb);
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_bad text[];
begin
  if not public.dashboard_db_is_base_table(p_table) then
    raise exception 'There is no table named %.', coalesce(nullif(p_table, ''), '(none)')
      using errcode = '22023';
  end if;
  if jsonb_typeof(v_filters) <> 'object' then
    raise exception 'The row filter has to be an object of column/value pairs.' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(v_filters)) > 5 then
    raise exception 'At most five columns can be filtered at once.' using errcode = '22023';
  end if;

  v_oid := format('public.%I', p_table)::regclass;

  select coalesce(jsonb_agg(jsonb_build_object(
           'name', a.attname,
           'type', format_type(a.atttypid, a.atttypmod),
           'nullable', not a.attnotnull,
           'primary_key', exists (
             select 1 from pg_index i
             where i.indrelid = a.attrelid and i.indisprimary and a.attnum = any (i.indkey)
           )
         ) order by a.attnum), '[]'::jsonb)
  into v_columns
  from pg_attribute a
  where a.attrelid = v_oid and a.attnum > 0 and not a.attisdropped;

  select coalesce(array_agg(a.attname::text order by k.ord), '{}')
  into v_pk
  from pg_index i
  join unnest(i.indkey) with ordinality k(attnum, ord) on true
  join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
  where i.indrelid = v_oid and i.indisprimary;

  select coalesce(array_agg(a.attname::text order by a.attnum), '{}'),
         coalesce(array_agg(a.attname::text)
                  filter (where a.atttypid in ('text'::regtype, 'varchar'::regtype,
                                               'bpchar'::regtype, 'name'::regtype)), '{}')
  into v_all, v_text
  from pg_attribute a
  where a.attrelid = v_oid and a.attnum > 0 and not a.attisdropped;

  -- A filter naming a column that does not exist is an error, not an empty
  -- result: an empty result would read as "no rows match" and invite a
  -- misguided repair.
  select array_agg(k) into v_bad
  from jsonb_object_keys(v_filters) k
  where not (k = any (v_all));
  if v_bad is not null then
    raise exception 'Unknown column(s) to filter %: %.', p_table, array_to_string(v_bad, ', ')
      using errcode = '42703';
  end if;

  if v_filters <> '{}'::jsonb then
    select string_agg(
             case
               when v_filters -> k = 'null'::jsonb then format('t.%I is null', k)
               else format('t.%I::text = (%L::jsonb ->> %L)', k, v_filters::text, k)
             end, ' and ' order by k)
    into v_filter
    from jsonb_object_keys(v_filters) k;
  end if;

  -- Search every text column, with the term's wildcards escaped so a `%` typed
  -- by a person searches for a per cent sign rather than returning everything.
  if v_term <> '' and array_length(v_text, 1) is not null then
    v_term := replace(replace(replace(v_term, '\', '\\'), '%', '\%'), '_', '\_');
    select ' where (' || string_agg(
             format('t.%I::text ilike %L', col, '%' || v_term || '%'), ' or ' order by col) || ')'
    into v_where
    from unnest(v_text) col;
  end if;

  if v_filter <> '' then
    v_where := case when v_where = '' then ' where (' || v_filter || ')' else v_where || ' and (' || v_filter || ')' end;
  end if;

  execute format('select count(*) from public.%I t%s', p_table, v_where) into v_total;

  if p_order <> '' and p_order = any (v_all) then
    v_order := format('t.%I %s', p_order, case when lower(coalesce(p_dir, 'asc')) = 'desc' then 'desc' else 'asc' end);
  elsif array_length(v_pk, 1) is not null then
    select string_agg(format('t.%I asc', col), ', ')
    into v_order
    from unnest(v_pk) col;
  else
    v_order := 't.ctid';
  end if;

  execute format(
    'select coalesce(jsonb_agg(x.row_json), ''[]''::jsonb) from ('
    'select to_jsonb(t) as row_json from public.%I t%s order by %s limit %s offset %s'
    ') x',
    p_table, v_where, v_order, v_limit, v_offset
  ) into v_rows;

  return jsonb_build_object(
    'table', p_table,
    'columns', v_columns,
    'primary_key', to_jsonb(v_pk),
    'rows', v_rows,
    'total', v_total,
    'limit', v_limit,
    'offset', v_offset,
    'search', v_term,
    'order', v_order,
    'filters', v_filters,
    'read_only', p_table = any (public.dashboard_db_protected_tables())
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 2. The public door for reading, unchanged except for the new argument
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_table_rows(
  p_table text,
  p_limit integer default 50,
  p_offset integer default 0,
  p_search text default '',
  p_order text default '',
  p_dir text default 'asc',
  p_filters jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
begin
  if not public.dashboard_has_permission('settings') then
    raise exception 'This page needs the Settings permission.' using errcode = '42501';
  end if;
  return public.dashboard_db_rows(
    p_table,
    least(greatest(coalesce(p_limit, 50), 1), 200),
    greatest(coalesce(p_offset, 0), 0),
    coalesce(p_search, ''),
    coalesce(p_order, ''),
    coalesce(p_dir, 'asc'),
    coalesce(p_filters, '{}'::jsonb)
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 3. Writing a batch, one audit record per row
--
-- Each row runs inside its own block, so a failed row records its error and
-- the rest of the batch still lands. The alternative — one failure rolling back
-- forty good edits — is how an operator loses track of what actually happened.
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_rows_write(
  p_table text,
  p_action text,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_actor uuid := public.dashboard_current_user_id();
  v_actor_name text;
  v_rows jsonb := coalesce(p_rows, '[]'::jsonb);
  v_item jsonb;
  v_result jsonb;
  v_results jsonb := '[]'::jsonb;
  v_ok integer := 0;
  v_failed integer := 0;
  v_index integer := 0;
begin
  if not public.dashboard_has_permission('settings') then
    raise exception 'This page needs the Settings permission.' using errcode = '42501';
  end if;
  if jsonb_typeof(v_rows) <> 'array' then
    raise exception 'A batch write needs an array of rows.' using errcode = '22023';
  end if;
  if jsonb_array_length(v_rows) > 500 then
    raise exception 'A batch write takes at most 500 rows; this one asked for %.', jsonb_array_length(v_rows)
      using errcode = '22023';
  end if;

  select coalesce(nullif(btrim(u.display_name), ''), u.username)
  into v_actor_name
  from public.dashboard_users u
  where u.id = v_actor;

  for v_item in select * from jsonb_array_elements(v_rows) loop
    v_index := v_index + 1;
    begin
      v_result := public.dashboard_db_write(
        p_table,
        p_action,
        coalesce(v_item -> 'key', '{}'::jsonb),
        coalesce(v_item -> 'values', '{}'::jsonb),
        v_actor,
        coalesce(v_actor_name, 'dashboard')
      );
      v_ok := v_ok + 1;
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'line', v_index,
        'ok', true,
        'key', coalesce(v_item -> 'key', '{}'::jsonb),
        'after', v_result -> 'after'
      ));
    exception when others then
      v_failed := v_failed + 1;
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'line', v_index,
        'ok', false,
        'key', coalesce(v_item -> 'key', '{}'::jsonb),
        'error', sqlerrm,
        'sqlstate', sqlstate
      ));
    end;
  end loop;

  return jsonb_build_object(
    'table', p_table,
    'action', lower(btrim(coalesce(p_action, ''))),
    'summary', jsonb_build_object('ok', v_ok, 'failed', v_failed, 'total', v_index),
    'results', v_results
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. Grants: internals stay private, the three doors are reachable
-- ---------------------------------------------------------------------------

revoke all on function public.dashboard_db_rows(text, integer, integer, text, text, text, jsonb) from public;

revoke all on function public.dashboard_table_rows(text, integer, integer, text, text, text, jsonb) from public;
revoke all on function public.dashboard_rows_write(text, text, jsonb) from public;

grant execute on function public.dashboard_table_rows(text, integer, integer, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.dashboard_rows_write(text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
