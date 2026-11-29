import { currentUser, onAuthChange, whenProfileReady } from '../auth';
import { getPosts, dateBn } from '../api';
import { navigate } from '../router';
import { sb } from '../supabase';
import { SITE } from '../strings';
import type { View } from '../types';
import { B, bn, esc, toast } from '../utils';
import { avatar } from './account';

type Row = Record<string, any>;
type Section = 'overview' | 'content' | 'comments' | 'forum' | 'notifications' | 'messages';
const sections: [Section, string, string][] = [
  ['overview', 'ড্যাশবোর্ড', 'fa-chart-line'], ['content', 'আমার কন্টেন্ট', 'fa-file-lines'],
  ['comments', 'মন্তব্য', 'fa-comments'], ['forum', 'ফোরাম', 'fa-comment-dots'],
  ['notifications', 'বিজ্ঞপ্তি', 'fa-bell'], ['messages', 'বার্তা', 'fa-envelope'],
];
const empty = '<p class="ud-empty">এখানে এখনো কিছু নেই।</p>';
const number = (n: unknown) => bn(Number(n) || 0);
const date = (value: unknown) => dateBn(String(value || ''));
const loading = '<p class="ud-empty" role="status"><i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> লোড হচ্ছে…</p>';
const failed = '<p class="ud-error" role="alert">তথ্য লোড করা যায়নি। পুনরায় চেষ্টা করুন।</p>';
const icon = (name: string) => `<i class="fa-solid ${name}" aria-hidden="true"></i>`;

export function userDashboardPage(): View {
  const user = currentUser();
  if (!user) {
    navigate(`${B}/login?next=${encodeURIComponent('/my-dashboard')}`, { replace: true });
    return { title: SITE.name, html: '' };
  }
  const userId = user.id;
  return {
    title: `আমার ড্যাশবোর্ড | ${SITE.name}`,
    description: 'আপনার কন্টেন্ট, কার্যক্রম ও বার্তা।',
    html: `<section class="container ud" aria-label="আমার ড্যাশবোর্ড">
      <div class="ud-welcome"><div>${avatar(user, 'avatar--xl')}<div><span class="ud-eyebrow">আমার অ্যাকাউন্ট</span><h1>স্বাগতম, ${esc(user.name)}</h1><p>${esc(user.email)}</p></div></div><a class="btn btn--ghost btn--sm" href="${B}/profile">${icon('fa-user-pen')} প্রোফাইল সম্পাদনা</a></div>
      <div class="ud-layout"><nav class="ud-nav" aria-label="ড্যাশবোর্ড বিভাগ">${sections.map(([key, label, ico]) => `<button type="button" data-section="${key}" class="${key === 'overview' ? 'is-active' : ''}" aria-current="${key === 'overview' ? 'page' : 'false'}">${icon(ico)}<span>${label}</span><span class="ud-badge" data-badge="${key}" hidden></span></button>`).join('')}</nav>
      <div class="ud-main"><div class="ud-toolbar"><h2 data-title>ড্যাশবোর্ড</h2><button class="btn btn--ghost btn--sm" type="button" data-refresh>${icon('fa-rotate-right')} রিফ্রেশ</button></div><div data-panel>${loading}</div></div></div>
    </section>`,
    mount(root) {
      let active: Section = 'overview';
      let generation = 0;
      let alive = true;
      const listeners = new AbortController();
      const stopAuth = onAuthChange((next) => {
        if (next?.id !== userId && alive) {
          alive = false; generation++; chart?.destroy();
          panel.innerHTML = '';
          navigate(`${B}/login?next=${encodeURIComponent('/my-dashboard')}`, { replace: true });
        }
      });
      let chart: { destroy(): void } | undefined;
      let notifications: Row[] | null = null;
      let messages: Row[] | null = null;
      const panel = root.querySelector<HTMLElement>('[data-panel]')!;
      const current = (g: number) => alive && currentUser()?.id === userId && g === generation;
      async function query(result: PromiseLike<{ data: any; error: any }>): Promise<any> {
        const { data, error } = await result;
        if (error) throw error;
        return data;
      }
      function badge(section: Section, n: number) {
        const el = root.querySelector<HTMLElement>(`[data-badge="${section}"]`)!;
        el.hidden = n === 0; el.textContent = number(n);
      }
      const list = (table: string, cols: string) => query(sb.from(table).select(cols).eq('user_id', userId).order('created_at', { ascending: false }).limit(200)) as Promise<Row[]>;
      async function refreshBadges() {
        const [n, m] = await Promise.allSettled([
          list('user_notifications', 'id,user_id,kind,title,body,related_id,is_read,created_at'),
          list('admin_messages', 'id,user_id,sender,subject,body,is_read,created_at'),
        ]);
        if (!alive || currentUser()?.id !== userId) return;
        if (n.status === 'fulfilled') { notifications = n.value; badge('notifications', notifications.filter((r) => !r.is_read).length); }
        if (m.status === 'fulfilled') { messages = m.value; badge('messages', messages.filter((r) => r.sender === 'admin' && !r.is_read).length); }
      }
      const card = (title: string, value: unknown, ico: string, sub = '') => `<article class="ud-stat">${icon(ico)}<div><span>${title}</span><strong>${value == null ? '—' : number(value)}</strong>${sub ? `<small>${sub}</small>` : ''}</div></article>`;
      const wrap = (title: string, inner: string, more = '') => `<section class="ud-card"><div class="ud-card-head"><h3>${title}</h3>${more}</div>${inner}</section>`;
      const row = (title: string, body: string, meta: string, link = '') => `<article class="ud-row"><div><strong>${link ? `<a href="${esc(link)}">${esc(title)}</a>` : esc(title)}</strong>${body ? `<p>${esc(body)}</p>` : ''}<small>${esc(meta)}</small></div></article>`;
      async function showOverview(g: number) {
        const [score, totals, series, activity] = await Promise.allSettled([
          query(sb.rpc('contributor_score', { p_user_id: userId, p_from: null, p_to: null })),
          query(sb.rpc('user_view_totals', { p_user_id: userId })),
          query(sb.rpc('user_view_series', { p_user_id: userId, p_days: 30 })),
          query(sb.rpc('forum_activity', { p_user_id: userId, p_limit: 5 })),
        ]);
        if (!current(g)) return;
        const s: Row | null = score.status === 'fulfilled' ? score.value : null;
        const v: Row | null = totals.status === 'fulfilled' ? totals.value : null;
        const f: Row | null = activity.status === 'fulfilled' ? activity.value : null;
        const totalViews = v ? (Number(v.article_views || 0) + Number(v.music_views || 0) + Number(v.forum_views || 0)) : null;
        panel.innerHTML = `<div class="ud-stats">${card('অবদান পয়েন্ট', s?.points, 'fa-star')}${card('মোট ভিউ', totalViews, 'fa-eye')}${card('প্রকাশিত লেখা', s?.articles, 'fa-file-lines')}${card('গান', s?.songs, 'fa-music')}${card('মন্তব্য', s?.comments, 'fa-comments')}${card('ফোরাম আলোচনা', f?.counts?.discussions, 'fa-comment-dots')}</div>
          ${score.status === 'rejected' || totals.status === 'rejected' || activity.status === 'rejected' ? '<p class="ud-error" role="status">কিছু পরিসংখ্যান এই মুহূর্তে পাওয়া যাচ্ছে না।</p>' : ''}
          <div class="ud-grid">${wrap('গত ৩০ দিনের ভিউ', series.status === 'fulfilled' ? '<div class="ud-chart"><canvas data-chart role="img" aria-label="গত ৩০ দিনের দৈনিক ভিউ"></canvas></div><p class="ud-hint">আপনার প্রকাশিত লেখা, গান ও আলোচনার দৈনিক ভিউ</p>' : failed)}
          ${wrap('ভিউ বিশ্লেষণ', v ? `<div class="ud-breakdown"><p><span>প্রবন্ধ</span><strong>${number(v.article_views)}</strong></p><p><span>গান</span><strong>${number(v.music_views)}</strong></p><p><span>ফোরাম</span><strong>${number(v.forum_views)}</strong></p><p><span>মোট দর্শক</span><strong>${number(v.visitors)}</strong></p><p><span>শুনেছেন (মিনিট)</span><strong>${number(v.minutes_listened)}</strong></p></div>` : failed)}</div>
          ${wrap('দ্রুত শুরু', `<div class="ud-actions"><a class="btn btn--primary" href="${B}/blog_submission">${icon('fa-pen')} লেখা জমা দিন</a><a class="btn btn--ghost" href="${B}/add-music">${icon('fa-music')} গান যোগ করুন</a><a class="btn btn--ghost" href="${B}/add-book">${icon('fa-book')} বই যোগ করুন</a><a class="btn btn--ghost" href="${B}/forum">${icon('fa-comments')} ফোরাম</a><a class="btn btn--ghost" href="${B}/music">${icon('fa-music')} মিউজিক</a><a class="btn btn--ghost" href="${B}/profile">${icon('fa-user')} প্রোফাইল</a></div>`)}`;
        if (series.status === 'fulfilled') {
          try {
            const { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler } = await import('chart.js');
            if (!current(g)) return;
            Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler);
            const days = series.value as Row[];
            chart = new Chart(panel.querySelector<HTMLCanvasElement>('[data-chart]')!, { type: 'line', data: { labels: days.map((d) => date(d.day)), datasets: [{ label: 'ভিউ', data: days.map((d) => Number(d.views) || 0), borderColor: '#b24e3a', backgroundColor: 'rgba(178,78,58,.08)', fill: true, tension: .3, pointRadius: 2 }] }, options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { ticks: { maxTicksLimit: 6 } } }, plugins: { legend: { display: false } } } });
          } catch { const canvas = panel.querySelector<HTMLElement>('[data-chart]'); if (canvas) canvas.outerHTML = '<p class="ud-error">চার্ট লোড করা যায়নি।</p>'; }
        }
      }
      async function showContent(g: number) {
        const [articles, tracks, posts, books] = await Promise.allSettled([
          list('submitted_blogs', 'id,user_id,title,content_title,status,created_at,converted_blog_id'),
          list('music_tracks', 'id,user_id,title,artist,views_count,created_at'), getPosts(), query(sb.rpc('my_reader_books')),
        ]);
        if (!current(g)) return;
        const postList = posts.status === 'fulfilled' ? posts.value : [];
        const articleHtml = articles.status === 'fulfilled' ? articles.value.map((r) => row(r.content_title || r.title || 'লেখা', '', `${r.status || ''} · ${date(r.created_at)}`, postList.find((p) => p.id === r.converted_blog_id)?.path ? `${B}${postList.find((p) => p.id === r.converted_blog_id)!.path}` : '')).join('') || empty : failed;
        const musicHtml = tracks.status === 'fulfilled' ? tracks.value.map((r) => row(r.title, r.artist || '', `${number(r.views_count)} ভিউ · ${date(r.created_at)}`, `${B}/music`)).join('') || empty : failed;
        const bookHtml = books.status === 'fulfilled' ? ((books.value as Row[]) || []).map((r) => row(r.title, '', `${r.status || ''} · ${date(r.created_at)}`)).join('') || empty : failed;
        panel.innerHTML = wrap('আমার লেখা', articleHtml, `<a href="${B}/blog_submission">নতুন লেখা</a>`) + wrap('আমার গান', musicHtml, `<a href="${B}/add-music">নতুন গান</a>`) + wrap('আমার বই', bookHtml, `<a href="${B}/add-book">নতুন বই</a>`) + '<p class="ud-hint">প্রতিটি তালিকায় সাম্প্রতিক ২০০টি দেখানো হয়।</p>';
      }
      async function showComments(g: number) {
        const [items, posts] = await Promise.allSettled([list('comments', 'id,user_id,blog_id,blog_title,content,status,created_at'), getPosts()]);
        if (!current(g)) return;
        const p = posts.status === 'fulfilled' ? posts.value : [];
        panel.innerHTML = wrap('আমার মন্তব্য', items.status === 'fulfilled' ? items.value.map((r) => { const post = p.find((x) => x.id === r.blog_id); return row(r.blog_title || 'মন্তব্য', r.content, `${r.status || ''} · ${date(r.created_at)}`, post ? `${B}${post.path}` : ''); }).join('') || empty : failed) + '<p class="ud-hint">সাম্প্রতিক ২০০টি মন্তব্য দেখানো হয়।</p>';
      }
      async function showForum(g: number) {
        try {
          const data: Row = await query(sb.rpc('forum_activity', { p_user_id: userId, p_limit: 50 }));
          if (!current(g)) return;
          const discussions: Row[] = data?.discussions || [], replies: Row[] = data?.replies || [];
          panel.innerHTML = `<div class="ud-stats">${card('আলোচনা', data?.counts?.discussions, 'fa-comment-dots')}${card('উত্তর', data?.counts?.replies, 'fa-reply')}${card('প্রতিক্রিয়া', data?.counts?.reactions, 'fa-heart')}</div>` + wrap('আমার আলোচনা', discussions.map((r) => row(r.title, r.excerpt || '', `${number(r.views_count)} ভিউ · ${date(r.created_at)}`, `${B}/forum/${encodeURIComponent(r.id)}`)).join('') || empty) + wrap('আমার উত্তর', replies.map((r) => row(r.discussion_title || 'উত্তর', r.excerpt || '', date(r.created_at), `${B}/forum/${encodeURIComponent(r.discussion_id)}`)).join('') || empty) + '<p class="ud-hint">প্রকাশিত সাম্প্রতিক ৫০টি আলোচনা ও উত্তর।</p>';
        } catch { if (current(g)) panel.innerHTML = failed; }
      }
      async function showNotifications(g: number) {
        try {
          notifications = await list('user_notifications', 'id,user_id,kind,title,body,related_id,is_read,created_at');
          if (!current(g)) return;
          badge('notifications', notifications.filter((r) => !r.is_read).length);
          panel.innerHTML = wrap('বিজ্ঞপ্তি', notifications.map((r) => `<article class="ud-row ${r.is_read ? '' : 'ud-row--unread'}"><div><strong>${esc(r.title)}</strong><p>${esc(r.body)}</p><small>${esc(date(r.created_at))}</small></div>${r.is_read ? '' : `<button type="button" class="btn btn--ghost btn--sm" data-read-notice="${esc(r.id)}">পড়েছি</button>`}</article>`).join('') || empty, notifications.some((r) => !r.is_read) ? '<button class="btn btn--ghost btn--sm" type="button" data-read-all>সব পড়েছি</button>' : '') + '<p class="ud-hint">সাম্প্রতিক ২০০টি বিজ্ঞপ্তি।</p>';
        } catch { if (current(g)) panel.innerHTML = failed; }
      }
      async function showMessages(g: number) {
        try {
          messages = await list('admin_messages', 'id,user_id,sender,subject,body,is_read,created_at');
          if (!current(g)) return;
          badge('messages', messages.filter((r) => r.sender === 'admin' && !r.is_read).length);
          const html = [...messages].reverse().map((r) => `<article class="ud-message ${r.sender === 'user' ? 'ud-message--mine' : ''}"><strong>${r.sender === 'user' ? 'আপনি' : 'সম্পাদক'}</strong><p>${esc(r.body)}</p><small>${esc(date(r.created_at))}</small></article>`).join('') || empty;
          panel.innerHTML = wrap('সম্পাদকের সাথে বার্তা', `<div class="ud-messages">${html}</div><form class="ud-message-form" data-message-form><label for="ud-message">নতুন বার্তা</label><textarea id="ud-message" name="body" required maxlength="5000" rows="3" placeholder="আপনার বার্তা লিখুন…"></textarea><button type="submit" class="btn btn--primary">${icon('fa-paper-plane')} পাঠান</button><p class="ud-error" data-message-error role="alert" hidden></p></form>`, messages.some((r) => r.sender === 'admin' && !r.is_read) ? '<button class="btn btn--ghost btn--sm" type="button" data-read-messages>পড়েছি</button>' : '') + '<p class="ud-hint">সাম্প্রতিক ২০০টি বার্তা।</p>';
        } catch { if (current(g)) panel.innerHTML = failed; }
      }
      async function render() {
        const g = ++generation;
        chart?.destroy(); chart = undefined;
        panel.innerHTML = loading;
        root.querySelector<HTMLElement>('[data-title]')!.textContent = sections.find(([key]) => key === active)![1];
        root.querySelectorAll<HTMLButtonElement>('[data-section]').forEach((b) => { const selected = b.dataset.section === active; b.classList.toggle('is-active', selected); b.setAttribute('aria-current', selected ? 'page' : 'false'); });
        await whenProfileReady(); if (!current(g)) return;
        try { await ({ overview: showOverview, content: showContent, comments: showComments, forum: showForum, notifications: showNotifications, messages: showMessages })[active](g); }
        catch { if (current(g)) panel.innerHTML = failed; }
      }
      root.addEventListener('click', async (event) => {
        const target = event.target as Element;
        const section = target.closest<HTMLButtonElement>('[data-section]');
        if (section) { active = section.dataset.section as Section; void render(); return; }
        if (target.closest('[data-refresh]')) { void refreshBadges(); void render(); return; }
        const read = target.closest<HTMLButtonElement>('[data-read-notice]');
        const all = target.closest('[data-read-all]');
        const readMessages = target.closest('[data-read-messages]');
        if (!read && !all && !readMessages) return;
        try {
          if (readMessages) await query(sb.from('admin_messages').update({ is_read: true }).eq('user_id', userId).eq('sender', 'admin').eq('is_read', false));
          else {
            let q = sb.from('user_notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
            if (read) q = q.eq('id', read.dataset.readNotice!);
            await query(q);
          }
          if (currentUser()?.id === userId && alive) { void refreshBadges(); void render(); }
        } catch { toast('আপডেট করা যায়নি। আবার চেষ্টা করুন।'); }
      }, { signal: listeners.signal });
      root.addEventListener('submit', async (event) => {
        const form = (event.target as HTMLElement).closest<HTMLFormElement>('[data-message-form]');
        if (!form) return;
        event.preventDefault();
        const body = String(new FormData(form).get('body') || '').trim(); if (!body || currentUser()?.id !== userId) return;
        const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!; button.disabled = true;
        try {
          await query(sb.from('admin_messages').insert({ user_id: userId, sender: 'user', subject: '', body, is_read: false }));
          if (alive && currentUser()?.id === userId && active === 'messages') void render();
        } catch { const e = form.querySelector<HTMLElement>('[data-message-error]')!; e.textContent = 'বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।'; e.hidden = false; button.disabled = false; }
      }, { signal: listeners.signal });
      void refreshBadges(); void render();
      return () => { alive = false; generation++; stopAuth(); listeners.abort(); chart?.destroy(); };
    },
  };
}
