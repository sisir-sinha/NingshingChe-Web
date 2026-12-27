import type { Db } from './db.js';
import { bn, dateBn, nfc, plainText, safeLike } from './format.js';

/**
 * Reader-facing reads. Everything here is public data, and every query that can
 * return a draft is filtered to `status=eq.Publish` on the server — the service
 * key bypasses row-level security, so these filters are the security, not a
 * convenience.
 */
const PUBLISHED = 'eq.Publish';

interface BlogRow {
  id: string;
  title: string;
  sub_title: string | null;
  image: string | null;
  content: string | null;
  category_title: string | null;
  category_slug: string | null;
  author_name: string | null;
  author_image: string | null;
  tags: string[] | null;
  slug: string | null;
  is_slider: boolean | null;
  is_feature: boolean | null;
  is_special_article: boolean | null;
  views_count: number | null;
  reading_time_minutes: number | null;
  published_date: string | null;
  created_at: string;
  seo_description: string | null;
  status: string | null;
}

const BLOG_LIST_COLUMNS =
  'id,title,sub_title,image,category_title,category_slug,author_name,author_image,tags,slug,is_slider,is_feature,is_special_article,views_count,reading_time_minutes,published_date,created_at,seo_description';

export interface Article {
  id: string;
  path: string;
  title: string;
  subtitle: string;
  category: string;
  date: string;
  iso: string;
  author: string;
  authorImage: string;
  tags: string[];
  image: string;
  excerpt: string;
  featured: boolean;
  slider: boolean;
  special: boolean;
  minutes: number;
  views: number;
}

export interface ArticleDetail extends Article {
  content: string;
  seoDescription: string;
}

const isoOf = (row: BlogRow): string => (row.published_date || row.created_at || '').slice(0, 10);

export function toArticle(row: BlogRow): Article {
  const iso = isoOf(row);
  const slug = nfc(row.slug);
  return {
    id: row.id,
    path: `/${iso.slice(0, 4)}/${iso.slice(5, 7)}/${slug}.kehem`,
    title: nfc(row.title),
    subtitle: nfc(row.sub_title),
    category: nfc(row.category_title),
    date: dateBn(iso),
    iso,
    author: nfc(row.author_name),
    authorImage: row.author_image || '',
    tags: (row.tags ?? []).map(nfc).filter(Boolean),
    image: row.image || '',
    excerpt: plainText(row.seo_description || row.sub_title || '', 180),
    featured: Boolean(row.is_feature),
    slider: Boolean(row.is_slider),
    special: Boolean(row.is_special_article),
    minutes: Number(row.reading_time_minutes) || 3,
    views: Number(row.views_count) || 0,
  };
}

async function blogRows(db: Db, filters: Record<string, string>, order = 'published_date.desc', limit = 20): Promise<Article[]> {
  const { rows } = await db.select<BlogRow>('blogs', {
    select: BLOG_LIST_COLUMNS,
    filters: { status: PUBLISHED, ...filters },
    order: `${order}.nullslast`,
    limit,
  });
  return rows.map(toArticle);
}

export async function home(db: Db) {
  const [sliders, featured, latest, special, bookRows, categoryRows, authorRows, settingsRows] = await Promise.all([
    blogRows(db, { is_slider: 'eq.true' }, 'published_date.desc', 5),
    blogRows(db, { is_feature: 'eq.true' }, 'published_date.desc', 6),
    blogRows(db, {}, 'published_date.desc', 12),
    blogRows(db, { is_special_article: 'eq.true' }, 'published_date.desc', 4),
    db.select('pdf_books', { order: 'book_published_date.desc.nullslast', limit: 6 }),
    db.select<BlogRow>('blogs', { select: 'category_title,category_slug', filters: { status: PUBLISHED }, limit: 1000 }),
    db.select<BlogRow>('blogs', { select: 'author_name,author_image', filters: { status: PUBLISHED }, limit: 1000 }),
    db.select<{ site_title: string; site_description: string; logo_url: string; site_tagline: string; facebook_url: string; youtube_url: string; whatsapp_url: string; contact_email: string }>(
      'settings',
      { limit: 1 }
    ),
  ]);

  const categoryCounts = new Map<string, { name: string; slug: string; count: number }>();
  for (const row of categoryRows.rows) {
    const name = nfc(row.category_title);
    if (!name) continue;
    const entry = categoryCounts.get(name) ?? { name, slug: nfc(row.category_slug), count: 0 };
    entry.count += 1;
    categoryCounts.set(name, entry);
  }
  const authorCounts = new Map<string, { name: string; image: string; count: number }>();
  for (const row of authorRows.rows) {
    const name = nfc(row.author_name);
    if (!name) continue;
    const entry = authorCounts.get(name) ?? { name, image: row.author_image || '', count: 0 };
    entry.count += 1;
    authorCounts.set(name, entry);
  }

  return {
    sliders: sliders.length ? sliders : latest.slice(0, 5),
    featured,
    latest,
    special,
    categories: [...categoryCounts.values()].sort((a, b) => b.count - a.count),
    authors: [...authorCounts.values()].sort((a, b) => b.count - a.count).slice(0, 12),
    books: bookRows.rows,
    settings: settingsRows.rows[0] ?? null,
  };
}

export async function listArticles(
  db: Db,
  params: { category?: string; tag?: string; author?: string; q?: string; page?: number; limit?: number }
) {
  const limit = Math.min(Math.max(Number(params.limit) || 12, 1), 50);
  const page = Math.max(Number(params.page) || 1, 1);
  const filters: Record<string, string> = {};
  if (params.category) filters.category_title = `eq.${nfc(params.category)}`;
  if (params.author) filters.author_name = `eq.${nfc(params.author)}`;
  if (params.tag) filters.tags = `cs.{${safeLike(params.tag).replace(/\s/g, '_')}}`;
  if (params.q) filters.or = `(title.ilike.*${safeLike(params.q)}*,seo_description.ilike.*${safeLike(params.q)}*)`;

  const { rows, total } = await db.select<BlogRow>('blogs', {
    select: BLOG_LIST_COLUMNS,
    filters: { status: PUBLISHED, ...filters },
    order: 'published_date.desc.nullslast',
    limit,
    offset: (page - 1) * limit,
    count: true,
  });
  const count = total ?? rows.length;
  return {
    items: rows.map(toArticle),
    total: count,
    page,
    pages: Math.max(1, Math.ceil(count / limit)),
  };
}

export async function getArticle(db: Db, slug: string): Promise<ArticleDetail | null> {
  const clean = nfc(slug).replace(/\.kehem$/i, '');
  const { rows } = await db.select<BlogRow>('blogs', {
    filters: { slug: `eq.${clean}`, status: PUBLISHED },
    limit: 1,
  });
  const row = rows[0];
  if (!row) return null;
  return { ...toArticle(row), content: row.content ?? '', seoDescription: nfc(row.seo_description) };
}

export async function listAuthors(db: Db) {
  const [authorRows, blogRows_] = await Promise.all([
    db.select<{ id: string; title: string; image: string; designation: string; description: string; is_verified: boolean; location: string }>(
      'authors',
      { order: 'title.asc', limit: 200 }
    ),
    db.select<BlogRow>('blogs', { select: 'author_name', filters: { status: PUBLISHED }, limit: 2000 }),
  ]);
  const counts = new Map<string, number>();
  for (const row of blogRows_.rows) {
    const name = nfc(row.author_name);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return authorRows.rows.map((row) => ({
    id: row.id,
    name: nfc(row.title),
    role: nfc(row.designation),
    image: row.image || '',
    bio: plainText(row.description, 240),
    verified: Boolean(row.is_verified),
    location: nfc(row.location),
    count: counts.get(nfc(row.title)) ?? 0,
  }));
}

export async function listBooks(db: Db) {
  const { rows } = await db.select<{
    id: string; title: string; image: string; book_published_date: string; link: string;
    file_storage_path: string; author_or_editor: string; page_count: number; description: string; category: string;
  }>('pdf_books', { order: 'book_published_date.desc.nullslast', limit: 200 });
  return rows.map((row) => ({
    id: row.id,
    title: nfc(row.title),
    published: dateBn(row.book_published_date),
    cover: row.image || '',
    file: row.link || row.file_storage_path || '',
    author: nfc(row.author_or_editor),
    pages: Number(row.page_count) || 0,
    category: nfc(row.category),
    description: plainText(row.description, 240),
  }));
}

export async function listMusic(db: Db, limit = 100) {
  const { rows } = await db.select<{
    id: string; title: string; artist: string; album: string; genre: string; audio_url: string;
    thumbnail_url: string; duration_seconds: number; lyrics: string; video_link: string; love_count: number;
    views_count: number; bn_title: string; bn_artist: string;
  }>('music_tracks', { order: 'sort_order.asc.nullslast', limit: Math.min(Math.max(limit, 1), 200) });
  return rows.map((row) => ({
    id: row.id,
    title: nfc(row.bn_title) || nfc(row.title),
    artist: nfc(row.bn_artist) || nfc(row.artist),
    album: nfc(row.album),
    genre: nfc(row.genre),
    audio: row.audio_url || '',
    image: row.thumbnail_url || '',
    duration: Number(row.duration_seconds) || 0,
    lyrics: plainText(row.lyrics, 4000),
    video: row.video_link || '',
    loves: Number(row.love_count) || 0,
    views: Number(row.views_count) || 0,
  }));
}

export async function listForum(db: Db) {
  const [categoryRows, discussionRows] = await Promise.all([
    db.select<{ id: string; slug: string; title: string; description: string; position: number; is_locked: boolean }>(
      'forum_categories',
      { order: 'position.asc', limit: 100 }
    ),
    db.select<{
      id: string; category_id: string; title: string; body: string; status: string; views_count: number;
      replies_count: number; last_reply_at: string; created_at: string; author_name: string; is_official: boolean;
    }>('forum_discussions', {
      filters: { status: PUBLISHED },
      order: 'last_reply_at.desc.nullslast',
      limit: 50,
    }),
  ]);
  return {
    categories: categoryRows.rows.map((row) => ({
      id: row.id,
      slug: nfc(row.slug),
      title: nfc(row.title),
      description: nfc(row.description),
      locked: Boolean(row.is_locked),
    })),
    discussions: discussionRows.rows.map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      title: nfc(row.title),
      excerpt: plainText(row.body, 180),
      author: nfc(row.author_name) || 'সদস্য',
      official: Boolean(row.is_official),
      views: Number(row.views_count) || 0,
      replies: Number(row.replies_count) || 0,
      lastReplyAt: row.last_reply_at || row.created_at,
      createdAt: row.created_at,
    })),
  };
}

export async function getTopic(db: Db, id: string) {
  const { rows } = await db.select<{
    id: string; title: string; body: string; status: string; views_count: number; replies_count: number;
    created_at: string; author_name: string; is_official: boolean; category_id: string;
  }>('forum_discussions', { filters: { id: `eq.${nfc(id)}`, status: PUBLISHED }, limit: 1 });
  const discussion = rows[0];
  if (!discussion) return null;
  const replies = await db.select<{ id: string; body: string; author_name: string; is_official: boolean; created_at: string; parent_id: string }>(
    'forum_replies',
    { filters: { discussion_id: `eq.${discussion.id}`, status: PUBLISHED }, order: 'created_at.asc', limit: 200 }
  );
  return {
    id: discussion.id,
    title: nfc(discussion.title),
    body: discussion.body ?? '',
    author: nfc(discussion.author_name) || 'সদস্য',
    official: Boolean(discussion.is_official),
    views: Number(discussion.views_count) || 0,
    createdAt: discussion.created_at,
    replies: replies.rows.map((row) => ({
      id: row.id,
      body: row.body ?? '',
      author: nfc(row.author_name) || 'সদস্য',
      official: Boolean(row.is_official),
      createdAt: row.created_at,
      parentId: row.parent_id,
      date: dateBn(row.created_at),
    })),
  };
}

export async function listComments(db: Db, blogId: string) {
  const { rows } = await db.select<{ id: string; name: string; content: string; created_at: string; avatar_url: string; address: string }>(
    'comments',
    { filters: { blog_id: `eq.${nfc(blogId)}`, status: PUBLISHED }, order: 'created_at.asc', limit: 200 }
  );
  return rows.map((row) => ({
    id: row.id,
    name: nfc(row.name) || 'অতিথি',
    text: plainText(row.content, 4000),
    date: dateBn(row.created_at),
    picture: row.avatar_url || '',
    address: nfc(row.address),
    count: bn(Number(row.content?.length ?? 0)),
  }));
}
