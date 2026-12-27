-- Dashboard → Database: the schema, the rows, and the record of every write.
--
-- One page in the dashboard needs three things the public API cannot give it:
-- the catalog (information_schema / pg_catalog is not reachable through
-- PostgREST), a way to read a table it has no route for, and a way to correct a
-- field without asking for a deploy. This migration supplies exactly those, in
-- two layers:
--
--   dashboard_db_*      the work. Callable by the owner (migrations, service
--                       role) only — EXECUTE is revoked from anon/authenticated.
--   dashboard_*         the doors. SECURITY DEFINER, gated on the dashboard's own
--                       session header (`x-dashboard-session`, migration 004)
--                       and the Settings permission, and the only functions
--                       granted to anon/authenticated.
--
-- Row writes are recorded in public.dashboard_data_audit with the values before
-- and after, so "who changed this and to what" is answerable afterwards. The
-- auth tables (users, roles, sessions) are read-only here on purpose: Users &
-- Roles is their supported door, and deleting a role from a grid would lock
-- people out of the dashboard itself.

begin;

-- ---------------------------------------------------------------------------
-- 1. The audit trail
-- ---------------------------------------------------------------------------

create table if not exists public.dashboard_data_audit (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_name text not null default '',
  table_name text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  row_key jsonb not null default '{}'::jsonb,
  before_row jsonb,
  after_row jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

comment on table public.dashboard_data_audit is
  'Every row the dashboard Database page wrote: the primary key, the values before and after, and who did it. Filled only by dashboard_db_write(); a client can never insert here.';

create index if not exists dashboard_data_audit_created_idx
  on public.dashboard_data_audit (created_at desc);
create index if not exists dashboard_data_audit_table_idx
  on public.dashboard_data_audit (table_name, created_at desc);

alter table public.dashboard_data_audit enable row level security;
revoke all on public.dashboard_data_audit from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------

-- A real base table in the public schema. Views, foreign tables and the system
-- catalogs are not writable from a grid, so they are not offered.
create or replace function public.dashboard_db_is_base_table(p_table text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_catalog
as $fn$
  select exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname = p_table
  );
$fn$;

-- Tables the page shows but refuses to write.
create or replace function public.dashboard_db_protected_tables()
returns text[]
language sql
immutable
as $fn$
  select array[
    'dashboard_users',
    'dashboard_roles',
    'dashboard_sessions',
    'dashboard_data_audit'
  ]::text[];
$fn$;

-- ---------------------------------------------------------------------------
-- 3. The snapshot: every table, every field, every policy
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_db_schema()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_tables jsonb := '[]'::jsonb;
  v_functions jsonb := '[]'::jsonb;
  r record;
  v_rows bigint;
  v_columns jsonb;
begin
  for r in
    select c.oid,
           c.relname as name,
           c.relrowsecurity as rls,
           c.relforcerowsecurity as forced_rls,
           obj_description(c.oid, 'pg_class') as comment
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname
  loop
    -- An exact count, because "how many rows does this table really hold" is the
    -- first question anybody asks of a schema page. A table that refuses (a
    -- permission or a lock) reports null instead of failing the whole snapshot.
    begin
      execute format('select count(*) from public.%I', r.name) into v_rows;
    exception when others then
      v_rows := null;
    end;

    select coalesce(jsonb_agg(jsonb_build_object(
             'name', a.attname,
             'type', format_type(a.atttypid, a.atttypmod),
             'nullable', not a.attnotnull,
             'default', pg_get_expr(d.adbin, d.adrelid),
             'identity', (a.attidentity <> '' or a.attgenerated <> ''),
             'primary_key', exists (
               select 1 from pg_index i
               where i.indrelid = a.attrelid and i.indisprimary and a.attnum = any (i.indkey)
             ),
             'unique', exists (
               select 1 from pg_index i
               where i.indrelid = a.attrelid and i.indisunique
                 and i.indnkeyatts = 1 and a.attnum = any (i.indkey)
             ),
             'references', (
               select jsonb_build_object('table', fc.relname, 'column', fa.attname)
               from pg_constraint f
               join pg_class fc on fc.oid = f.confrelid
               join pg_attribute fa on fa.attrelid = f.confrelid and fa.attnum = f.confkey[1]
               where f.conrelid = a.attrelid and f.contype = 'f' and a.attnum = any (f.conkey)
               limit 1
             ),
             'comment', col_description(a.attrelid, a.attnum)
           ) order by a.attnum), '[]'::jsonb)
      into v_columns
    from pg_attribute a
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = r.oid and a.attnum > 0 and not a.attisdropped;

    v_tables := v_tables || jsonb_build_array(jsonb_build_object(
      'name', r.name,
      'rows', v_rows,
      'rls', r.rls,
      'forced_rls', r.forced_rls,
      'comment', r.comment,
      'primary_key', coalesce((
        select jsonb_agg(a.attname order by k.ord)
        from pg_index i
        join unnest(i.indkey) with ordinality k(attnum, ord) on true
        join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
        where i.indrelid = r.oid and i.indisprimary
      ), '[]'::jsonb),
      'columns', v_columns,
      'indexes', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'name', ic.relname,
                 'unique', i.indisunique,
                 'primary', i.indisprimary,
                 'definition', pg_get_indexdef(i.indexrelid)
               ) order by ic.relname)
        from pg_index i
        join pg_class ic on ic.oid = i.indexrelid
        where i.indrelid = r.oid
      ), '[]'::jsonb),
      'constraints', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'name', con.conname,
                 'type', con.contype,
                 'definition', pg_get_constraintdef(con.oid)
               ) order by con.conname)
        from pg_constraint con
        where con.conrelid = r.oid
      ), '[]'::jsonb),
      'policies', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'name', p.polname,
                 'command', case p.polcmd
                   when 'r' then 'select' when 'a' then 'insert' when 'w' then 'update'
                   when 'd' then 'delete' else 'all' end,
                 'permissive', p.polpermissive,
                 'roles', coalesce((
                   select array_agg(pg_get_userbyid(x) order by pg_get_userbyid(x))
                   from unnest(p.polroles) x
                 ), '{}'::name[]),
                 'using', pg_get_expr(p.polqual, p.polrelid),
                 'with_check', pg_get_expr(p.polwithcheck, p.polrelid)
               ) order by p.polname)
        from pg_policy p
        where p.polrelid = r.oid
      ), '[]'::jsonb),
      'triggers', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'name', t.tgname,
                 'definition', pg_get_triggerdef(t.oid)
               ) order by t.tgname)
        from pg_trigger t
        where t.tgrelid = r.oid and not t.tgisinternal
      ), '[]'::jsonb),
      'grants', jsonb_build_object(
        'anon', jsonb_build_object(
          'select', has_table_privilege('anon', r.oid, 'SELECT'),
          'insert', has_table_privilege('anon', r.oid, 'INSERT'),
          'update', has_table_privilege('anon', r.oid, 'UPDATE'),
          'delete', has_table_privilege('anon', r.oid, 'DELETE')
        ),
        'authenticated', jsonb_build_object(
          'select', has_table_privilege('authenticated', r.oid, 'SELECT'),
          'insert', has_table_privilege('authenticated', r.oid, 'INSERT'),
          'update', has_table_privilege('authenticated', r.oid, 'UPDATE'),
          'delete', has_table_privilege('authenticated', r.oid, 'DELETE')
        )
      )
    ));
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
           'name', p.proname,
           'arguments', pg_get_function_identity_arguments(p.oid),
           'returns', pg_get_function_result(p.oid),
           'security_definer', p.prosecdef,
           'comment', obj_description(p.oid, 'pg_proc')
         ) order by p.proname), '[]'::jsonb)
  into v_functions
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f';

  return jsonb_build_object(
    'generated_at', to_jsonb(timezone('utc', now())),
    'schema', 'public',
    'tables', v_tables,
    'functions', v_functions,
    'audit', jsonb_build_object(
      'total', (select count(*) from public.dashboard_data_audit),
      'recent', coalesce((
        select jsonb_agg(x.row_json)
        from (
          select to_jsonb(a) as row_json
          from public.dashboard_data_audit a
          order by a.created_at desc
          limit 25
        ) x
      ), '[]'::jsonb)
    )
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. Reading rows: one page, with a search
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_db_rows(
  p_table text,
  p_limit integer default 50,
  p_offset integer default 0,
  p_search text default '',
  p_order text default '',
  p_dir text default 'asc'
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
  v_order text;
  v_rows jsonb := '[]'::jsonb;
  v_total bigint := 0;
  v_term text := btrim(coalesce(p_search, ''));
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if not public.dashboard_db_is_base_table(p_table) then
    raise exception 'There is no table named %.', coalesce(nullif(p_table, ''), '(none)')
      using errcode = '22023';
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

  -- Search every text column, with the term's wildcards escaped so a `%` typed
  -- by a person searches for a per cent sign rather than returning everything.
  if v_term <> '' and array_length(v_text, 1) is not null then
    v_term := replace(replace(replace(v_term, '\', '\\'), '%', '\%'), '_', '\_');
    select ' where (' || string_agg(
             format('t.%I::text ilike %L', col, '%' || v_term || '%'), ' or ' order by col) || ')'
    into v_where
    from unnest(v_text) col;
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
    'read_only', p_table = any (public.dashboard_db_protected_tables())
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 5. Writing a row, with an audit record
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_db_write(
  p_table text,
  p_action text,
  p_key jsonb,
  p_values jsonb,
  p_actor uuid,
  p_actor_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $fn$
declare
  v_oid oid;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_key jsonb := coalesce(p_key, '{}'::jsonb);
  v_values jsonb := coalesce(p_values, '{}'::jsonb);
  v_pk text[];
  v_cols text[];
  v_bad text[];
  v_generated text[];
  v_where text;
  v_sets text;
  v_columns_list text;
  v_record_list text;
  v_before jsonb;
  v_after jsonb;
begin
  if not public.dashboard_db_is_base_table(p_table) then
    raise exception 'There is no table named %.', coalesce(nullif(p_table, ''), '(none)')
      using errcode = '22023';
  end if;
  if p_table = any (public.dashboard_db_protected_tables()) then
    raise exception 'The % table is read-only from this page; use Users & Roles for it.', p_table
      using errcode = '42501';
  end if;
  if v_action not in ('insert', 'update', 'delete') then
    raise exception 'Unknown action %. Use insert, update or delete.', coalesce(p_action, '(none)')
      using errcode = '22023';
  end if;

  v_oid := format('public.%I', p_table)::regclass;

  select coalesce(array_agg(a.attname::text order by k.ord), '{}')
  into v_pk
  from pg_index i
  join unnest(i.indkey) with ordinality k(attnum, ord) on true
  join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
  where i.indrelid = v_oid and i.indisprimary;

  if array_length(v_pk, 1) is null then
    raise exception 'The % table has no primary key, so a single row cannot be identified safely.', p_table
      using errcode = '22023';
  end if;

  select coalesce(array_agg(a.attname::text), '{}'),
         coalesce(array_agg(a.attname::text)
                  filter (where a.attidentity <> '' or a.attgenerated <> ''), '{}')
  into v_cols, v_generated
  from pg_attribute a
  where a.attrelid = v_oid and a.attnum > 0 and not a.attisdropped;

  -- Never let a typo in a field name become a silent no-op.
  select array_agg(k) into v_bad
  from jsonb_object_keys(v_values) k
  where not (k = any (v_cols));
  if v_bad is not null then
    raise exception 'Unknown column(s) on %: %.', p_table, array_to_string(v_bad, ', ')
      using errcode = '42703';
  end if;

  select array_agg(k) into v_bad
  from jsonb_object_keys(v_values) k
  where k = any (v_generated) and v_action = 'update';
  if v_bad is not null and v_action = 'update' then
    raise exception 'A generated column cannot be written: %.', array_to_string(v_bad, ', ')
      using errcode = '428C9';
  end if;

  v_where := (
    select string_agg(format('t.%I::text = (%L::jsonb ->> %L)', col, v_key::text, col), ' and ')
    from unnest(v_pk) col
  );

  if v_action in ('update', 'delete') then
    if (select count(*) from unnest(v_pk) col where not (v_key ? col)) > 0 then
      raise exception 'The row key on % needs every primary-key column (%).',
        p_table, array_to_string(v_pk, ', ') using errcode = '22023';
    end if;
    execute format('select to_jsonb(t) from public.%I t where %s', p_table, v_where)
      into v_before;
    if v_before is null then
      raise exception 'That row is no longer in %.', p_table using errcode = 'P0002';
    end if;
  end if;

  if v_action = 'insert' then
    if v_values = '{}'::jsonb then
      execute format('with ins as (insert into public.%I default values returning *) select to_jsonb(ins) from ins', p_table)
        into v_after;
    else
      select string_agg(format('%I', k), ', ' order by ord),
             string_agg(format('r.%I', k), ', ' order by ord)
      into v_columns_list, v_record_list
      from jsonb_object_keys(v_values) with ordinality as keys(k, ord);

      execute format(
        'with ins as (insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L::jsonb) r returning *) select to_jsonb(ins) from ins',
        p_table, v_columns_list, v_record_list, p_table, v_values::text
      ) into v_after;
    end if;

  elsif v_action = 'update' then
    if v_values = '{}'::jsonb then
      raise exception 'Nothing to update.' using errcode = '22023';
    end if;

    -- `SET t.col` is not SQL: the alias belongs to the WHERE, not to the target.
    select string_agg(format('%I = r.%I', k, k), ', ' order by ord)
    into v_sets
    from jsonb_object_keys(v_values) with ordinality as keys(k, ord);

    execute format(
      'with upd as (update public.%I t set %s from (select * from jsonb_populate_record(null::public.%I, %L::jsonb)) r where %s returning t.*) select to_jsonb(upd) from upd',
      p_table, v_sets, p_table, v_values::text, v_where
    ) into v_after;

  else
    execute format('delete from public.%I as t where %s', p_table, v_where);
  end if;

  insert into public.dashboard_data_audit
    (actor_id, actor_name, table_name, action, row_key, before_row, after_row)
  values
    (p_actor, coalesce(p_actor_name, ''), p_table, v_action, v_key, v_before, v_after);

  return jsonb_build_object(
    'table', p_table,
    'action', v_action,
    'before', v_before,
    'after', v_after
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 6. The doors
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_schema_snapshot()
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
  return public.dashboard_db_schema();
end;
$fn$;

create or replace function public.dashboard_table_rows(
  p_table text,
  p_limit integer default 50,
  p_offset integer default 0,
  p_search text default '',
  p_order text default '',
  p_dir text default 'asc'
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
    coalesce(p_dir, 'asc')
  );
end;
$fn$;

create or replace function public.dashboard_row_write(
  p_table text,
  p_action text,
  p_key jsonb default '{}'::jsonb,
  p_values jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_actor uuid := public.dashboard_current_user_id();
  v_actor_name text;
begin
  if not public.dashboard_has_permission('settings') then
    raise exception 'This page needs the Settings permission.' using errcode = '42501';
  end if;
  select coalesce(nullif(btrim(u.display_name), ''), u.username)
  into v_actor_name
  from public.dashboard_users u
  where u.id = v_actor;

  return public.dashboard_db_write(
    p_table, p_action,
    coalesce(p_key, '{}'::jsonb), coalesce(p_values, '{}'::jsonb),
    v_actor, coalesce(v_actor_name, 'dashboard')
  );
end;
$fn$;

create or replace function public.dashboard_data_audit_recent(p_limit integer default 50)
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
  return coalesce((
    select jsonb_agg(x.row_json)
    from (
      select to_jsonb(a) as row_json
      from public.dashboard_data_audit a
      order by a.created_at desc
      limit least(greatest(coalesce(p_limit, 50), 1), 200)
    ) x
  ), '[]'::jsonb);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 7. Grants: the work stays private, the doors are reachable
-- ---------------------------------------------------------------------------

revoke all on function public.dashboard_db_is_base_table(text) from public;
revoke all on function public.dashboard_db_protected_tables() from public;
revoke all on function public.dashboard_db_schema() from public;
revoke all on function public.dashboard_db_rows(text, integer, integer, text, text, text) from public;
revoke all on function public.dashboard_db_write(text, text, jsonb, jsonb, uuid, text) from public;

revoke all on function public.dashboard_schema_snapshot() from public;
revoke all on function public.dashboard_table_rows(text, integer, integer, text, text, text) from public;
revoke all on function public.dashboard_row_write(text, text, jsonb, jsonb) from public;
revoke all on function public.dashboard_data_audit_recent(integer) from public;

grant execute on function public.dashboard_schema_snapshot() to anon, authenticated;
grant execute on function public.dashboard_table_rows(text, integer, integer, text, text, text) to anon, authenticated;
grant execute on function public.dashboard_row_write(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.dashboard_data_audit_recent(integer) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
