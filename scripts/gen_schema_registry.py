#!/usr/bin/env python3
"""Generate the dashboard's schema registry (schema-registry.js).

Sources, in order of authority:
  1. Live column lists captured from PostgREST (exact names + order).
  2. The numbered migrations in backend/supabase/migrations (types, defaults,
     keys, foreign keys, checks).
  3. Hand-written definitions for the nine core tables whose creating
     migration (001) is not in the repository, taken from the app and the
     dashboard code.
"""
import json, re, glob, os, sys

import argparse

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--migrations', default='../ningshingche/backend/supabase/migrations',
                    help='directory holding the numbered migration files')
parser.add_argument('--live', default='',
                    help='optional directory of live column samples (JSON) used to '
                         'cross-check the registry against the real database')
parser.add_argument('--out', default='public/dashboard/assets/js/schema-registry.js',
                    help='where to write schema-registry.js')
args = parser.parse_args()

MIG = args.migrations
LIVE = args.live

# ---------------------------------------------------------------- migrations
def strip_comments(sql):
    return re.sub(r'--[^\n]*', '', sql)

def split_top_level(body):
    parts, depth, cur = [], 0, ''
    for ch in body:
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if ch == ',' and depth == 0:
            parts.append(cur); cur = ''
        else:
            cur += ch
    if cur.strip():
        parts.append(cur)
    return [p.strip() for p in parts if p.strip()]

def parse_column(part):
    """'id uuid primary key default gen_random_uuid()' -> dict"""
    part = ' '.join(part.split())
    m = re.match(r'"?(\w+)"?\s+(.*)$', part)
    if not m:
        return None
    name, rest = m.group(1), m.group(2)
    col = {'name': name, 'type': '', 'nullable': True, 'pk': False,
           'default': None, 'fk': None, 'check': None, 'unique': False}
    # type: up to the first constraint keyword
    tm = re.match(r"([a-zA-Z_][\w ]*?(?:\(\d+(?:,\d+)?\))?(?:\[\])?)", rest)
    if tm:
        col['type'] = tm.group(1).strip()
        rest = rest[tm.end():]
    low = rest.lower()
    if 'primary key' in low:
        col['pk'] = True
        col['nullable'] = False
    if 'not null' in low:
        col['nullable'] = False
    if 'unique' in low:
        col['unique'] = True
    dm = re.search(r'\bdefault\b\s+(.+?)(?=\s+(?:not null|primary key|unique|references|check|constraint|on delete|on update)\b|$)', rest, re.I)
    if dm:
        col['default'] = dm.group(1).strip()
    fm = re.search(r'references\s+(?:public\.)?(\w+)\s*(?:\((\w+)\))?', rest, re.I)
    if fm:
        col['fk'] = {'table': fm.group(1), 'column': fm.group(2) or 'id', 'onDelete': None}
        od = re.search(r'on delete\s+(\w+(?:\s+\w+)?)', rest, re.I)
        if od:
            col['fk']['onDelete'] = od.group(1).strip().lower()
    cm = re.search(r'check\s*\((.*)\)\s*$', rest, re.I)
    if cm:
        col['check'] = cm.group(1).strip()
    return col

tables = {}
order = []

def ensure(name):
    if name not in tables:
        tables[name] = {'name': name, 'columns': [], 'pk': [], 'kind': 'table',
                        'migration': None, 'view': False}
        order.append(name)
    return tables[name]

for path in sorted(glob.glob(os.path.join(MIG, '*.sql'))):
    fname = os.path.basename(path)
    sql = strip_comments(open(path, encoding='utf-8').read())
    for m in re.finditer(r'create table (?:if not exists )?public\.(\w+)\s*\((.*?)\n\s*\);', sql, re.S | re.I):
        name, body = m.group(1), m.group(2)
        t = ensure(name)
        if t['migration'] is None:
            t['migration'] = fname
        for part in split_top_level(body):
            low = part.lower()
            if low.startswith(('primary key', 'foreign key', 'unique', 'check', 'constraint', 'exclude', 'like')):
                pm = re.search(r'primary key\s*\(([^)]+)\)', low)
                if pm:
                    t['pk'] = [c.strip().strip('"') for c in pm.group(1).split(',')]
                fm = re.search(r'foreign key\s*\((\w+)\)\s*references\s+(?:public\.)?(\w+)\s*(?:\((\w+)\))?', low)
                if fm:
                    colname, reft, refc = fm.groups()
                    for c in t['columns']:
                        if c['name'] == colname:
                            c['fk'] = {'table': reft, 'column': refc or 'id', 'onDelete': None}
                continue
            col = parse_column(part)
            if col and not any(c['name'] == col['name'] for c in t['columns']):
                t['columns'].append(col)
    # ALTER TABLE ... ADD COLUMN: one statement may add several columns,
    # separated by top-level commas, so parse the whole statement.
    for m in re.finditer(r'alter table (?:if exists )?public\.(\w+)\s+(.*?);', sql, re.S | re.I):
        name, rest = m.group(1), m.group(2)
        if 'add column' not in rest.lower():
            continue
        t = ensure(name)
        for clause in split_top_level(rest):
            cm = re.match(r'add column (?:if not exists )?(\w+)\s+(.*)$', clause, re.I | re.S)
            if not cm:
                continue
            colname, colrest = cm.group(1), ' '.join(cm.group(2).split())
            if any(c['name'] == colname for c in t['columns']):
                continue
            col = parse_column(f'{colname} {colrest}')
            if col:
                col['addedIn'] = fname
                t['columns'].append(col)
    for m in re.finditer(r'alter table (?:if exists )?public\.(\w+)\s+add\s+(?:constraint\s+\w+\s+)?primary key\s*\(([^)]+)\)', sql, re.I):
        t = ensure(m.group(1))
        t['pk'] = [c.strip().strip('"') for c in m.group(2).split(',')]
    for m in re.finditer(r'alter table (?:if exists )?public\.(\w+)\s+add\s+(?:constraint\s+\w+\s+)?foreign key\s*\((\w+)\)\s*references\s+(?:public\.)?(\w+)\s*(?:\((\w+)\))?', sql, re.I):
        t = ensure(m.group(1))
        for c in t['columns']:
            if c['name'] == m.group(2):
                c['fk'] = {'table': m.group(3), 'column': m.group(4) or 'id', 'onDelete': None}

# mark PKs from column-level flags
for t in tables.values():
    for c in t['columns']:
        if c['pk'] and c['name'] not in t['pk']:
            t['pk'].append(c['name'])

# ---------------------------------------------------------------- live columns
live = {}
for p in (glob.glob(os.path.join(LIVE, '*.json')) if LIVE else []):
    name = os.path.basename(p)[:-5]
    try:
        d = json.load(open(p))
        if isinstance(d, list) and d:
            live[name] = list(d[0].keys())
    except Exception:
        pass

# ---------------------------------------------------------------- core tables
# Migration 001 is not in the repository; these come from the live column
# lists plus the app/dashboard code that reads and writes them.
def C(name, type, nullable=True, pk=False, default=None, fk=None, check=None, unique=False, note=None, editable=True):
    d = {'name': name, 'type': type, 'nullable': nullable, 'pk': pk,
         'default': default, 'fk': fk, 'check': check, 'unique': unique,
         'editable': editable}
    if note:
        d['note'] = note
    return d

def FK(table, column='id', onDelete=None):
    return {'table': table, 'column': column, 'onDelete': onDelete}

TS = 'timestamptz'
NOW = "timezone('utc', now())"

core = {
 'authors': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('image', 'text', True, default="''"),
    C('imgbb_delete_url', 'text', True, default="''", note='ImgBB remote-delete link'),
    C('image_meta', 'jsonb', True, default="'{}'::jsonb"),
    C('designation', 'text', True, default="''"),
    C('description', 'text', True, default="''"),
    C('is_verified', 'boolean', False, default='false'),
    C('location', 'text', True, default="''"),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
 ],
 'blogs': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('sub_title', 'text', True, default="''"),
    C('image', 'text', True, default="''"),
    C('content', 'text', True, default="''", note='Article body (HTML)'),
    C('category_id', 'uuid', True, fk=FK('categories')),
    C('author_id', 'uuid', True, fk=FK('authors')),
    C('status', 'text', False, default="'Draft'", check="status in ('Draft','Publish')"),
    C('tags', 'text[]', True, default="'{}'::text[]", note='Free tags; tag_keys is derived'),
    C('seo_title', 'text', True, default="''"),
    C('seo_description', 'text', True, default="''"),
    C('video_link', 'text', True, default="''"),
    C('pdf_book_link', 'text', True, default="''"),
    C('slug', 'text', True, unique=True),
    C('is_slider', 'boolean', False, default='false'),
    C('is_feature', 'boolean', False, default='false'),
    C('is_special_article', 'boolean', False, default='false'),
    C('views_count', 'bigint', False, default='0'),
    C('reading_time_minutes', 'integer', False, default='0'),
    C('published_date', 'date', True),
    C('category_title', 'text', True, default="''", note='Denormalised copy of the category title'),
    C('category_slug', 'text', True, default="''", note='Denormalised copy of the category slug'),
    C('author_name', 'text', True, default="''", note='Denormalised copy of the author name'),
    C('author_image', 'text', True, default="''", note='Denormalised copy of the author image'),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
    C('imgbb_delete_url', 'text', True, default="''"),
    C('image_meta', 'jsonb', True, default="'{}'::jsonb"),
    C('inline_media', 'jsonb', True, default="'{}'::jsonb", note='Images embedded in the article body'),
    C('pdf_file_provider', 'text', False, default="'url'", check="in ('url','supabase-storage')"),
    C('pdf_storage_path', 'text', True, default="''"),
    C('pdf_file_size_mb', 'numeric(8,2)', False, default='0'),
    C('tag_keys', 'text[]', True, note='Generated from tags', editable=False),
 ],
 'categories': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('sub_title', 'text', True, default="''"),
    C('slug', 'text', True, unique=True),
    C('icon_name', 'text', True, default="''", note='Font Awesome icon name'),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
 ],
 'comments': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('blog_id', 'uuid', False, fk=FK('blogs', onDelete='cascade')),
    C('blog_title', 'text', True, default="''", note='Denormalised copy of the article title'),
    C('name', 'text', False),
    C('address', 'text', True, default="''"),
    C('phone', 'text', True, default="''"),
    C('email', 'text', True, default="''"),
    C('content', 'text', False),
    C('status', 'text', False, default="'Pending'", check="status in ('Pending','Approved','Rejected')"),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
    C('user_id', 'uuid', True, note='Set when a signed-in reader commented'),
    C('avatar_url', 'text', True, default="''"),
 ],
 'galleries': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('description', 'text', True, default="''"),
    C('image', 'text', True, default="''"),
    C('imgbb_delete_url', 'text', True, default="''"),
    C('image_meta', 'jsonb', True, default="'{}'::jsonb"),
    C('category', 'text', True, default="''"),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
 ],
 'pdf_books': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('image', 'text', True, default="''"),
    C('imgbb_delete_url', 'text', True, default="''"),
    C('image_meta', 'jsonb', True, default="'{}'::jsonb"),
    C('book_published_date', 'date', True),
    C('link', 'text', True, default="''"),
    C('file_provider', 'text', False, default="'url'", check="in ('url','supabase-storage')"),
    C('file_storage_path', 'text', True, default="''"),
    C('author_or_editor', 'text', True, default="''"),
    C('edition', 'text', True, default="''"),
    C('category', 'text', True, default="''"),
    C('page_count', 'integer', False, default='0'),
    C('file_size_mb', 'numeric(8,2)', False, default='0'),
    C('description', 'text', True, default="''"),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
 ],
 'submitted_blogs': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('designation', 'text', True, default="''"),
    C('address', 'text', True, default="''"),
    C('phone', 'text', True, default="''"),
    C('thumbnail', 'text', True, default="''"),
    C('imgbb_delete_url', 'text', True, default="''"),
    C('writer_name', 'text', False),
    C('writer_designation', 'text', True, default="''"),
    C('writer_profile_image', 'text', True, default="''"),
    C('writer_profile_delete_url', 'text', True, default="''"),
    C('writer_email', 'text', True, default="''"),
    C('writer_facebook', 'text', True, default="''"),
    C('content_title', 'text', True, default="''"),
    C('content', 'text', False, note='Article body (HTML)'),
    C('status', 'text', False, default="'Pending'", check="in ('Pending','Reviewed','Approved','Rejected')"),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
    C('user_id', 'uuid', True, note='The reader who submitted it'),
    C('converted_blog_id', 'uuid', True, fk=FK('blogs', onDelete='set null'), note='Set when approved into a blog'),
    C('reviewed_at', TS, True),
    C('inline_media', 'jsonb', True, default="'{}'::jsonb"),
 ],
 'videos': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False),
    C('title', 'text', False),
    C('video_link', 'text', True, default="''"),
    C('platform', 'text', True, default="''"),
    C('description', 'text', True, default="''"),
    C('thumbnail_url', 'text', True, default="''"),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
 ],
 'settings': [
    C('id', 'uuid', False, True, 'gen_random_uuid()', editable=False, note='Single-row table'),
    C('site_title', 'text', True, default="''"),
    C('site_description', 'text', True, default="''"),
    C('logo_url', 'text', True, default="''"),
    C('favicon_url', 'text', True, default="''"),
    C('default_seo_title', 'text', True, default="''"),
    C('default_seo_description', 'text', True, default="''"),
    C('contact_email', 'text', True, default="''"),
    C('contact_phone', 'text', True, default="''"),
    C('facebook_url', 'text', True, default="''"),
    C('youtube_url', 'text', True, default="''"),
    C('instagram_url', 'text', True, default="''"),
    C('hero_slider_enabled', 'boolean', False, default='true'),
    C('featured_articles_enabled', 'boolean', False, default='true'),
    C('special_articles_enabled', 'boolean', False, default='true'),
    C('allow_comments', 'boolean', False, default='true'),
    C('allow_user_submissions', 'boolean', False, default='true'),
    C('created_at', TS, False, default=NOW, editable=False),
    C('updated_at', TS, False, default=NOW, editable=False),
    C('site_tagline', 'text', True, default="''"),
    C('contact_address', 'text', True, default="''"),
    C('whatsapp_url', 'text', True, default="''"),
    C('play_store_url', 'text', True, default="''"),
    C('ad_image_url', 'text', True, default="''"),
    C('ad_link_url', 'text', True, default="''"),
 ],
}

# ---------------------------------------------------------------- views
views = {
 'blog_tag_counts': [
    C('tag_key', 'text', editable=False, note='Normalised tag key'),
    C('tag', 'text', editable=False, note='Most common spelling'),
    C('issue_year', 'integer', editable=False, note='Annual-issue year, if any'),
    C('is_issue', 'boolean', editable=False),
    C('total', 'bigint', editable=False, note='Articles carrying the tag'),
    C('published', 'bigint', editable=False, note='Published articles carrying the tag'),
    C('spellings', 'text[]', editable=False, note='All spellings seen'),
 ],
 'forum_discussion_rows': [
    C('id', 'uuid', editable=False),
    C('category_id', 'uuid', editable=False, fk=FK('forum_categories')),
    C('category_slug', 'text', editable=False),
    C('category_title', 'text', editable=False),
    C('title', 'text', editable=False),
    C('excerpt', 'text', editable=False, note='First 240 characters, tags stripped'),
    C('body', 'text', editable=False),
    C('author_id', 'uuid', editable=False, fk=FK('profiles')),
    C('author_name', 'text', editable=False),
    C('author_avatar_url', 'text', editable=False),
    C('status', 'text', editable=False),
    C('views_count', 'bigint', editable=False),
    C('replies_count', 'integer', editable=False),
    C('created_at', TS, editable=False),
    C('last_reply_at', TS, editable=False),
    C('updated_at', TS, editable=False),
    C('cover_image_url', 'text', editable=False),
    C('is_official', 'boolean', editable=False),
 ],
 'forum_reply_rows': [
    C('id', 'uuid', editable=False),
    C('discussion_id', 'uuid', editable=False, fk=FK('forum_discussions')),
    C('parent_id', 'uuid', editable=False, fk=FK('forum_replies')),
    C('author_id', 'uuid', editable=False, fk=FK('profiles')),
    C('author_name', 'text', editable=False),
    C('author_avatar_url', 'text', editable=False),
    C('body', 'text', editable=False),
    C('status', 'text', editable=False),
    C('created_at', TS, editable=False),
    C('like_count', 'bigint', editable=False),
    C('dislike_count', 'bigint', editable=False),
    C('agree_count', 'bigint', editable=False),
 ],
}

# ---------------------------------------------------------------- metadata
META = {
 'authors': ('Authors', 'Content', 'fa-user-pen', 'The writers behind the articles.'),
 'blogs': ('Blogs', 'Content', 'fa-newspaper', 'Articles — the heart of the magazine.'),
 'categories': ('Categories', 'Content', 'fa-layer-group', 'Article sections.'),
 'comments': ('Comments', 'Content', 'fa-comments', 'Reader comments on articles, with moderation status and soft-delete.'),
 'galleries': ('Galleries', 'Content', 'fa-images', 'Photo gallery entries.'),
 'pdf_books': ('PDF Books', 'Content', 'fa-books', 'Downloadable books and annual issues.'),
 'submitted_blogs': ('Submitted Blogs', 'Content', 'fa-file-pen', 'Reader-submitted articles awaiting review.'),
 'videos': ('Videos', 'Content', 'fa-video', 'Embedded videos.'),
 'reader_book_submissions': ('Reader Book Submissions', 'Content', 'fa-book-open', 'Books readers submitted for the library.'),
 'blog_tag_counts': ('Blog Tag Counts', 'Content', 'fa-tags', 'View: tag catalogue with per-tag article counts.'),
 'profiles': ('Profiles', 'Community', 'fa-user', 'Reader accounts (auth.users mirror).'),
 'user_blocks': ('User Blocks', 'Community', 'fa-user-slash', 'Who blocked whom.'),
 'user_notifications': ('User Notifications', 'Community', 'fa-bell', 'In-app notifications for readers.'),
 'admin_messages': ('Admin Messages', 'Community', 'fa-messages', 'Reader ↔ admin message threads.'),
 'account_deletion_requests': ('Account Deletion Requests', 'Community', 'fa-user-xmark', 'Readers asking for their account to be removed.'),
 'user_terms_acceptances': ('Terms Acceptances', 'Community', 'fa-file-contract', 'Who accepted which terms version, and how.'),
 'reader_activity': ('Reader Activity', 'Community', 'fa-chart-line', 'Daily reading seconds per reader (contributor board).'),
 'content_views': ('Content Views', 'Community', 'fa-eye', 'One row per counted view of a blog or track.'),
 'forum_categories': ('Forum Categories', 'Forum', 'fa-folder-open', 'Forum sections.'),
 'forum_discussions': ('Forum Discussions', 'Forum', 'fa-comment-dots', 'Forum threads.'),
 'forum_replies': ('Forum Replies', 'Forum', 'fa-reply', 'Answers, including nested replies (parent_id).'),
 'forum_reactions': ('Forum Reactions', 'Forum', 'fa-thumbs-up', 'Like / dislike / agree on an answer.'),
 'forum_discussion_rows': ('Forum Discussion Rows', 'Forum', 'fa-table-list', 'View: threads joined with category and author.'),
 'forum_reply_rows': ('Forum Reply Rows', 'Forum', 'fa-table-list', 'View: answers joined with author and reaction counts.'),
 'content_reports': ('Content Reports', 'Moderation', 'fa-flag', 'What readers reported, and the decision taken.'),
 'content_report_audit': ('Report Audit', 'Moderation', 'fa-scroll', 'Every decision on a report. Audit — do not edit.'),
 'moderation_account_events': ('Account Moderation Events', 'Moderation', 'fa-gavel', 'Warnings, restrictions and suspensions.'),
 'moderation_appeals': ('Moderation Appeals', 'Moderation', 'fa-scale-balanced', 'Appeals against a moderation event.'),
 'moderation_appeal_audit': ('Appeal Audit', 'Moderation', 'fa-scroll', 'Every decision on an appeal. Audit — do not edit.'),
 'moderation_report_evidence': ('Report Evidence', 'Moderation', 'fa-camera', 'Snapshot of the reported content at report time.'),
 'moderation_evidence_access_audit': ('Evidence Access Audit', 'Moderation', 'fa-scroll', 'Who opened report evidence. Audit — do not edit.'),
 'moderation_policy_categories': ('Policy Categories', 'Moderation', 'fa-book', 'The moderation policy catalogue.'),
 'moderation_policy_audit': ('Policy Audit', 'Moderation', 'fa-scroll', 'Every change to the policy catalogue. Audit — do not edit.'),
 'music_tracks': ('Music Tracks', 'Music', 'fa-music', 'The music library.'),
 'music_loves': ('Music Loves', 'Music', 'fa-heart', 'Who loved which track.'),
 'music_playlists': ('Music Playlists', 'Music', 'fa-list-music', 'Reader playlists.'),
 'music_playlist_tracks': ('Playlist Tracks', 'Music', 'fa-list-ul', 'Tracks inside a playlist, in order.'),
 'settings': ('Settings', 'System', 'fa-gear', 'Site-wide settings (single row).'),
 'app_language_files': ('App Language Files', 'System', 'fa-language', 'The translation CSVs the app downloads.'),
 'dashboard_users': ('Dashboard Users', 'Dashboard access', 'fa-user-shield', 'Dashboard logins. Password hashes — do not edit by hand.'),
 'dashboard_roles': ('Dashboard Roles', 'Dashboard access', 'fa-key', 'Roles and their menu permissions.'),
 'dashboard_sessions': ('Dashboard Sessions', 'Dashboard access', 'fa-id-card', 'Active dashboard sessions. Token hashes — do not edit by hand.'),
}

AUDIT = {'content_report_audit', 'moderation_appeal_audit', 'moderation_evidence_access_audit', 'moderation_policy_audit'}
SENSITIVE = {'password_hash', 'token_hash'}

# ---------------------------------------------------------------- assemble
def normalise(col):
    out = {
        'name': col['name'],
        'type': (col.get('type') or 'text').strip(),
        'nullable': bool(col.get('nullable', True)),
        'pk': bool(col.get('pk', False)),
        'default': col.get('default'),
        'unique': bool(col.get('unique', False)),
        'check': col.get('check'),
        'editable': bool(col.get('editable', True)),
    }
    if col.get('fk'):
        out['fk'] = col['fk']
    if col.get('note'):
        out['note'] = col['note']
    if col.get('addedIn'):
        out['addedIn'] = col['addedIn']
    return out

all_tables = {}
for name, cols in core.items():
    all_tables[name] = {'name': name, 'columns': [normalise(c) for c in cols],
                        'pk': [c['name'] for c in cols if c['pk']], 'kind': 'table'}
for name, t in tables.items():
    if name in all_tables:
        continue
    cols = [normalise(c) for c in t['columns']]
    all_tables[name] = {'name': name, 'columns': cols, 'pk': t['pk'], 'kind': 'table',
                        'migration': t.get('migration')}
for name, cols in views.items():
    all_tables[name] = {'name': name, 'columns': [normalise(c) for c in cols],
                        'pk': [], 'kind': 'view'}

# cross-check against live column lists; report drift
print('=== drift check (live vs registry) ===', file=sys.stderr)
for name, cols in live.items():
    reg = [c['name'] for c in all_tables[name]['columns']] if name in all_tables else []
    if reg != cols:
        print(f'{name}: live={cols}\n   registry={reg}', file=sys.stderr)
for name in all_tables:
    if name not in live and name not in views:
        print(f'{name}: no live sample (empty or restricted)', file=sys.stderr)

# relationships + reverse references
rels = []
for name, t in all_tables.items():
    for c in t['columns']:
        if c.get('fk'):
            rels.append({'from': name, 'column': c['name'],
                         'to': c['fk']['table'], 'toColumn': c['fk']['column'],
                         'onDelete': c['fk'].get('onDelete')})

out = []
for name in sorted(all_tables, key=lambda n: (META.get(n, ('', 'Z', ''))[1], n)):
    t = all_tables[name]
    label, group, icon, desc = META.get(name, (name, 'Other', 'fa-table', ''))
    entry = {
        'name': name, 'label': label, 'group': group, 'icon': icon,
        'kind': t['kind'], 'description': desc,
        'pk': t['pk'], 'columns': t['columns'],
        'audit': name in AUDIT,
        'relationships': [r for r in rels if r['from'] == name],
        'referencedBy': [r for r in rels if r['to'] == name],
    }
    if t.get('migration'):
        entry['migration'] = t['migration']
    out.append(entry)

js = []
js.append('/**')
js.append(' * Database schema registry — every table, view and field the app uses.')
js.append(' *')
js.append(' * Generated from the numbered migrations in backend/supabase/migrations,')
js.append(' * cross-checked against the live database. The Database page (database.js)')
js.append(' * renders this as the architecture view and drives its row editor from it.')
js.append(' *')
js.append(' * Regenerate after adding a migration: python3 scripts/gen_schema_registry.py')
js.append(' * (kept beside the generator so the two cannot drift apart silently).')
js.append(' */')
js.append('(function (NC) {')
js.append("  'use strict';")
js.append('')
js.append('  const TABLES = ' + json.dumps(out, ensure_ascii=False, indent=2) + ';')
js.append('')
js.append('  const byName = Object.fromEntries(TABLES.map((table) => [table.name, table]));')
js.append('')
js.append('  NC.schema = Object.freeze({')
js.append('    tables: TABLES,')
js.append('    byName,')
js.append('    groups: Object.freeze([...new Set(TABLES.map((table) => table.group))]),')
js.append('    relationships: Object.freeze(' + json.dumps(rels, ensure_ascii=False, indent=2) + '),')
js.append('    tableCount: TABLES.length,')
js.append('    fieldCount: TABLES.reduce((n, table) => n + table.columns.length, 0)')
js.append('  });')
js.append('})(window.NC);')
js.append('')

open(args.out, 'w', encoding='utf-8').write('\n'.join(js))
print(f'wrote {args.out}: {len(out)} tables, '
      f'{sum(len(t["columns"]) for t in out)} fields, {len(rels)} relationships', file=sys.stderr)
