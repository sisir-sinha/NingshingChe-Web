/**
 * The Database page's two architecture tabs: what each feature needs, and what
 * has been changed.
 *
 * `database.js` answers "what is in this table?" and `database-access.js` answers
 * "which policy lets me in?". Neither answers the two questions that came up
 * first in practice:
 *
 *   Architecture — the app promises things (a reader can block someone, report a
 *                  thread, have a comment withdrawn). Is each promise still
 *                  backed by its table, its fields and a policy? A rename in a
 *                  migration otherwise surfaces as a dead button in the app.
 *
 *   Activity     — every row changed from this page, with the values before and
 *                  after and who changed them.
 *
 * Both read one snapshot from `dashboard_schema_snapshot()`
 * (supabase/2026-12-16_dashboard_database_console.sql), which is gated on the
 * dashboard session header and the Settings permission like every other page.
 * When that function is not installed yet, the Architecture tab falls back to
 * the generated registry so it still renders — and says which source it used,
 * because a registry can lag the database and a live catalog cannot.
 *
 * This file plugs into `database.js` the same way `database-access.js` does:
 * `NC.dbConsole.tabs` extends the tab bar and `NC.dbConsole.render(tab)` supplies
 * the panel. Nothing here touches another tab's markup.
 */
(function (NC) {
  'use strict';

  const { escapeHTML, formatDateTime, number } = NC.utils;

  const FEATURES = Object.freeze([
    {
      id: 'block-user',
      label: 'Block user',
      icon: 'fa-ban',
      blurb: 'A reader blocks another; neither sees the other\'s threads, answers or comments. The block is a row keyed by both ids.',
      tables: [
        { name: 'user_blocks', why: 'the block itself — one row per (blocker, blocked) pair', columns: ['blocker_id', 'blocked_id', 'created_at'] },
        { name: 'profiles', why: 'the name and avatar shown for a blocked reader', columns: ['id', 'name'] }
      ]
    },
    {
      id: 'report-content',
      label: 'Report user, article, forum, comment',
      icon: 'fa-flag',
      blurb: 'The report button writes a report of any type; the Reports queue reviews it, records the decision and can unpublish the content.',
      tables: [
        { name: 'content_reports', why: 'one row per report — type, target, reason, status, decision', columns: ['content_type', 'content_id', 'reported_user_id', 'reporter_user_id', 'reason', 'status', 'decision_reason'] },
        { name: 'content_report_audit', why: 'who decided what, and when', columns: ['report_id', 'moderator_id', 'action', 'previous_status', 'new_status'] },
        { name: 'moderation_report_evidence', why: 'a snapshot of the reported text, kept even after the author edits it', columns: ['report_id', 'content_type', 'content_id', 'snapshot'] }
      ]
    },
    {
      id: 'articles',
      label: 'Articles and blogs',
      icon: 'fa-newspaper',
      blurb: 'The magazine itself: published articles, their authors, categories and tags. Status decides whether a reader sees one.',
      tables: [
        { name: 'blogs', why: 'the article: body, status, author, category, tags, view count', columns: ['title', 'content', 'status', 'author_id', 'category_id', 'tags', 'views_count', 'published_date'] },
        // The byline lives in `title`, not `name`: authors.title is the writer's
        // name as the magazine prints it.
        { name: 'authors', why: 'the byline and biography', columns: ['title', 'designation'] },
        { name: 'categories', why: 'the section an article is filed under', columns: ['title', 'slug'] }
      ]
    },
    {
      id: 'forum',
      label: 'Forum threads, answers, reactions',
      icon: 'fa-comment-dots',
      blurb: 'Reader-written threads and the answers under them, including answers to answers and the reactions on those answers.',
      tables: [
        { name: 'forum_categories', why: 'the boards a thread is filed under', columns: ['slug', 'title', 'is_locked'] },
        { name: 'forum_discussions', why: 'the thread: title, body, board, author, status, counters', columns: ['category_id', 'user_id', 'title', 'body', 'status', 'replies_count', 'last_reply_at'] },
        { name: 'forum_replies', why: 'an answer, and a reply to an answer through parent_id', columns: ['discussion_id', 'user_id', 'body', 'status', 'parent_id'] },
        { name: 'forum_reactions', why: 'the reactions on an answer', columns: ['reply_id', 'reactor_key', 'kind'] }
      ]
    },
    {
      id: 'comments',
      label: 'Blog comments',
      icon: 'fa-comments',
      blurb: 'Comments under articles, written by signed-in readers. Publishing is a status, so a withdrawn comment stays on record.',
      tables: [
        { name: 'comments', why: 'the comment, its author, its status and the avatar the app shows', columns: ['blog_id', 'user_id', 'content', 'status', 'name', 'avatar_url'] }
      ]
    },
    {
      id: 'removed-content',
      label: 'Deleted / removed content',
      icon: 'fa-trash-can',
      blurb: 'Nothing is deleted quietly: a comment or an answer is withdrawn with a status, so the row survives the decision made about it.',
      tables: [
        { name: 'comments', why: 'status Unpublish = withdrawn from readers', columns: ['status', 'blog_id', 'user_id'] },
        { name: 'forum_replies', why: 'status Removed = an answer taken down', columns: ['status', 'discussion_id'] },
        { name: 'forum_discussions', why: 'a whole thread taken down', columns: ['status'] },
        { name: 'blogs', why: 'an article unpublished', columns: ['status'] }
      ]
    },
    {
      id: 'account-moderation',
      label: 'Restrictions, appeals, deletion',
      icon: 'fa-user-shield',
      blurb: 'Restricting or closing an account is an event with a reason, an audit line and an appeal route — not a flag flipped on a profile.',
      tables: [
        { name: 'moderation_account_events', why: 'the restriction: who, why, until when', columns: ['target_user_id', 'moderator_id', 'action', 'reason', 'expires_at'] },
        { name: 'moderation_appeals', why: 'the reader\'s appeal and its outcome', columns: ['event_id', 'user_id', 'explanation', 'status', 'outcome_reason'] },
        { name: 'moderation_appeal_audit', why: 'the appeal\'s history', columns: ['appeal_id'] },
        { name: 'moderation_policy_categories', why: 'the policy a restriction cites', columns: ['code'] },
        { name: 'moderation_policy_audit', why: 'a change to a policy, and who made it', columns: ['policy_code', 'moderator_id', 'previous_value', 'new_value'] },
        { name: 'moderation_evidence_access_audit', why: 'who opened a report\'s evidence, and when', columns: ['report_id', 'dashboard_user_id', 'accessed_at'] },
        { name: 'account_deletion_requests', why: 'a reader asking for their account to be removed', columns: ['email', 'reason', 'status'] }
      ]
    },
    {
      id: 'reader-accounts',
      label: 'Reader accounts, terms, profiles',
      icon: 'fa-user-group',
      blurb: 'Who is signed in, what they accepted and when, and the public profile the app shows.',
      tables: [
        { name: 'profiles', why: 'the reader: name, photo, bio, public-profile switch', columns: ['id', 'name', 'about', 'avatar_url', 'public_profile_enabled'] },
        { name: 'user_terms_acceptances', why: 'which terms version each reader accepted', columns: ['user_id', 'terms_version', 'accepted_at'] },
        { name: 'reader_activity', why: 'the days a reader was active, for the dashboard charts', columns: ['user_id', 'day'] }
      ]
    },
    {
      id: 'submissions',
      label: 'Reader submissions',
      icon: 'fa-file-pen',
      blurb: 'A reader writes an article; approving it converts the submission into a blog and remembers which one.',
      tables: [
        { name: 'submitted_blogs', why: 'the submission: author details, body, status, converted_blog_id', columns: ['title', 'content', 'writer_name', 'status', 'converted_blog_id', 'user_id'] }
      ]
    },
    {
      id: 'music',
      label: 'Music',
      icon: 'fa-music',
      blurb: 'Tracks, album and artist fields, loves, and the playlists a reader builds.',
      tables: [
        { name: 'music_tracks', why: 'the track: audio, artist, album, lyrics, love and view counters', columns: ['title', 'audio_url', 'artist', 'album', 'lyrics', 'love_count', 'views_count'] },
        { name: 'music_loves', why: 'one row per reader who loved a track', columns: ['track_id', 'user_id'] },
        { name: 'music_playlists', why: 'a saved playlist', columns: ['id', 'user_id'] },
        { name: 'music_playlist_tracks', why: 'the tracks in it, and their order', columns: ['playlist_id', 'track_id'] }
      ]
    },
    {
      id: 'library',
      label: 'Digital library',
      icon: 'fa-books',
      blurb: 'PDF books the magazine keeps, and book details readers submit for review.',
      tables: [
        { name: 'pdf_books', why: 'the book, its file and its metadata', columns: ['title', 'link', 'author_or_editor', 'page_count'] },
        { name: 'reader_book_submissions', why: 'a reader\'s book suggestion awaiting review', columns: ['user_id', 'title', 'status', 'published_book_id'] }
      ]
    },
    {
      id: 'notifications',
      label: 'Notifications and messages',
      icon: 'fa-bell',
      blurb: 'Inbox items the app shows a reader, messages an editor sends, and announcements the app displays.',
      tables: [
        { name: 'user_notifications', why: 'one inbox line per reader', columns: ['user_id', 'kind', 'title', 'body', 'is_read'] },
        { name: 'admin_messages', why: 'a message from the magazine to one reader', columns: ['user_id', 'sender', 'subject', 'body', 'is_read'] },
        { name: 'app_announcements', why: 'a card shown in the app, with its window', columns: ['kind', 'title', 'body', 'is_active', 'priority'] }
      ]
    },
    {
      id: 'engagement',
      label: 'Views and engagement',
      icon: 'fa-chart-simple',
      blurb: 'The counters behind "most read": one row per view of an article, thread, track or book.',
      tables: [
        { name: 'content_views', why: 'a view: what, by whom (hashed), how long', columns: ['content_type', 'content_id', 'viewer_key', 'seconds_listened'] },
        { name: 'blogs', why: 'the denormalised counter the app reads', columns: ['views_count'] },
        { name: 'music_tracks', why: 'the same for a track', columns: ['views_count'] }
      ]
    },
    {
      id: 'media',
      label: 'Galleries and videos',
      icon: 'fa-images',
      blurb: 'Photo galleries and the video links the app plays.',
      tables: [
        { name: 'galleries', why: 'a gallery and its images', columns: ['title'] },
        { name: 'videos', why: 'a video link and its platform', columns: ['title', 'video_link', 'platform'] }
      ]
    },
    {
      id: 'languages',
      label: 'Interface languages',
      icon: 'fa-language',
      blurb: 'One key,value CSV per language, downloaded by the app. Edited on the Languages page, not here.',
      tables: [
        { name: 'app_language_files', why: 'the published CSV the app fetches', columns: ['lang', 'label', 'csv', 'row_count'] }
      ]
    },
    {
      id: 'dashboard-access',
      label: 'Dashboard access',
      icon: 'fa-key',
      blurb: 'Who may sign in to this dashboard and what their role may open. Read-only from the Data tab — Users & Roles is the supported door.',
      tables: [
        { name: 'dashboard_users', why: 'an editor, their role and their lock state', columns: ['username', 'display_name', 'role_id', 'is_active'] },
        { name: 'dashboard_roles', why: 'a role and the menu keys it may open', columns: ['name', 'slug', 'menu_permissions'] },
        { name: 'dashboard_sessions', why: 'a signed-in browser, hashed and expiring', columns: ['user_id', 'token_hash', 'expires_at', 'revoked_at'] }
      ]
    },
    {
      id: 'site-settings',
      label: 'Site settings',
      icon: 'fa-gear',
      blurb: 'The single settings row the website and the app read for titles, contact details and feature switches.',
      tables: [
        { name: 'settings', why: 'one row, many switches', columns: ['site_title', 'contact_email', 'allow_comments', 'allow_user_submissions'] }
      ]
    },
    {
      id: 'data-audit',
      label: 'Changes made from this page',
      icon: 'fa-clock-rotate-left',
      blurb: 'Every row written from the Data tab, with the values before and after and who did it.',
      tables: [
        { name: 'dashboard_data_audit', why: 'the trail — written by the RPC, never by a client', columns: ['actor_name', 'table_name', 'action', 'row_key', 'before_row', 'after_row'] }
      ]
    }
  ]);

  const TABS = Object.freeze([
    { id: 'architecture', icon: 'fa-sitemap', label: 'Architecture' },
    { id: 'activity', icon: 'fa-clock-rotate-left', label: 'Activity' }
  ]);

  const state = {
    snapshot: null,
    source: '',
    error: null,
    loading: null,
    filter: 'all'
  };

  // ------------------------------------------------------------ the catalog

  /** The generated registry, reshaped to look like the live snapshot. */
  function fromRegistry() {
    const registry = NC.schema;
    if (!registry || !Array.isArray(registry.tables)) return null;
    return {
      source: 'registry',
      tables: registry.tables.map((table) => ({
        name: table.name,
        rows: null,
        rls: null,
        policies: null,
        primary_key: (table.columns || []).filter((column) => column.pk).map((column) => column.name),
        columns: (table.columns || []).map((column) => ({ name: column.name, type: column.type, nullable: column.nullable })),
        comment: table.description || ''
      })),
      audit: null
    };
  }

  function snapshot() {
    if (state.snapshot) return Promise.resolve(state.snapshot);
    if (state.loading) return state.loading;
    state.loading = (async () => {
      try {
        const live = await NC.api.rpc('dashboard_schema_snapshot');
        state.snapshot = { source: 'live', tables: live.tables || [], audit: live.audit || null };
        state.error = null;
      } catch (error) {
        const fallback = fromRegistry();
        state.error = error;
        state.snapshot = fallback
          ? { ...fallback, error: NC.api.userMessage(error, 'The live schema could not be read.') }
          : null;
      }
      state.source = (state.snapshot && state.snapshot.source) || '';
      return state.snapshot;
    })().finally(() => { state.loading = null; });
    return state.loading;
  }

  function tables() { return (state.snapshot && state.snapshot.tables) || []; }
  function tableByName(name) { return tables().find((table) => table.name === name) || null; }

  function reload() {
    state.snapshot = null;
    state.error = null;
    const panel = document.querySelector('[data-dbc-panel]');
    if (panel) panel.innerHTML = skeletonHtml();
    snapshot().then(() => paint());
  }

  // ------------------------------------------------------------- the probe

  function probeFeature(feature, catalog) {
    const list = catalog || tables();
    const byName = new Map(list.map((table) => [table.name, table]));
    const results = feature.tables.map((entry) => {
      const table = byName.get(entry.name) || null;
      const present = new Set(((table && table.columns) || []).map((column) => column.name));
      const missingColumns = table ? (entry.columns || []).filter((name) => !present.has(name)) : (entry.columns || []);
      const policiesKnown = Array.isArray(table && table.policies);
      const issues = [];
      let status = 'ok';
      if (!table) { issues.push('table is missing'); status = 'danger'; }
      else {
        if (missingColumns.length) { issues.push(`missing ${missingColumns.join(', ')}`); status = 'danger'; }
        if (table.rls === false) { issues.push('row level security is off'); status = 'danger'; }
        if (policiesKnown && !table.policies.length) {
          issues.push('no policy — service role only');
          if (status === 'ok') status = 'warning';
        }
        if (!policiesKnown) issues.push('policy not checked (registry source)');
        if (table.rows === 0) issues.push('no rows yet');
      }
      return { entry, table, missingColumns, issues, status, policiesKnown };
    });
    const status = results.some((row) => row.status === 'danger') ? 'danger'
      : results.some((row) => row.status === 'warning') ? 'warning' : 'ok';
    return { feature, results, status };
  }

  function featureStatuses(catalog) { return FEATURES.map((feature) => probeFeature(feature, catalog)); }

  function unmappedTables(catalog) {
    const claimed = new Set();
    FEATURES.forEach((feature) => feature.tables.forEach((entry) => claimed.add(entry.name)));
    return (catalog || tables()).filter((table) => !claimed.has(table.name));
  }

  // ------------------------------------------------------------- the markup

  function skeletonHtml() {
    return `<div class="dbc-panel"><div class="dbc-loading"><i class="fa-regular fa-spinner-third fa-spin" aria-hidden="true"></i>Reading the catalog…</div></div>`;
  }

  function chip(tone, text, title) {
    return `<span class="dbc-chip dbc-chip-${tone}"${title ? ` title="${escapeHTML(title)}"` : ''}>${escapeHTML(text)}</span>`;
  }

  function architectureHtml() {
    const statuses = featureStatuses();
    const problems = statuses.filter((status) => status.status !== 'ok');
    const shown = state.filter === 'problems' ? problems : statuses;
    const unmapped = unmappedTables();
    const sourceNote = state.source === 'live'
      ? chip('success', 'live catalog', 'Read from dashboard_schema_snapshot() — this is the database as it is now.')
      : chip('warning', 'generated registry', 'The live schema RPC did not answer, so this is the registry committed to the repository. It can lag the database.');

    return `<div class="dbc-panel" data-dbc-panel>
      <div class="dbc-toolbar">
        <div class="dbc-filter">
          <button type="button" class="btn btn-sm ${state.filter === 'all' ? 'btn-primary' : 'btn-secondary'}" data-dbc-filter="all">All ${statuses.length}</button>
          <button type="button" class="btn btn-sm ${state.filter === 'problems' ? 'btn-primary' : 'btn-secondary'}" data-dbc-filter="problems">Needs attention ${problems.length}</button>
        </div>
        <div class="dbc-toolbar-right">
          ${sourceNote}
          <button type="button" class="btn btn-sm btn-secondary" data-dbc-reload><i class="fa-regular fa-rotate" aria-hidden="true"></i>Re-read</button>
        </div>
      </div>
      ${state.snapshot && state.snapshot.error ? NC.components.notice(`${state.snapshot.error} Showing the committed registry instead — a field added since the last regeneration will not appear here.`, 'warning') : ''}
      ${problems.length
        ? NC.components.notice(`${problems.length} feature${problems.length === 1 ? '' : 's'} reference something the database no longer has, or a table only the service role can reach.`, 'warning')
        : NC.components.notice('Every feature is backed by its table, its fields and a policy the app can use.', 'success')}
      <div class="dbc-features">
        ${shown.map(featureCard).join('') || NC.components.emptyState({ icon: 'fa-circle-check', title: 'Nothing needs attention', description: 'Switch back to All to see every feature.' })}
      </div>
      <div class="dbc-section">
        <h3 class="dbc-section-title">Every table, and who claims it</h3>
        ${unmapped.length
          ? NC.components.notice(`${unmapped.length} table${unmapped.length === 1 ? ' is' : 's are'} not named by any feature above: ${unmapped.map((table) => table.name).join(', ')}. A join table or an audit trail legitimately has no menu of its own — but this is the list to read when a feature seems to have no home.`, 'info')
          : NC.components.notice('Every table in the schema belongs to a feature above.', 'success')}
      </div>
    </div>`;
  }

  function featureCard(status) {
    const { feature, results } = status;
    const tone = status.status === 'danger' ? 'danger' : status.status === 'warning' ? 'warning' : 'success';
    const label = status.status === 'danger' ? 'Needs attention' : status.status === 'warning' ? 'Service role only' : 'Backed by the schema';
    const rows = results.map((result) => {
      const table = result.table;
      const policy = !table ? chip('danger', 'missing')
        : !result.policiesKnown ? chip('neutral', 'not checked')
          : !table.rls ? chip('danger', 'RLS off')
            : !table.policies.length ? chip('warning', 'no policy')
              : chip('success', `${table.policies.length} polic${table.policies.length === 1 ? 'y' : 'ies'}`);
      return `<tr>
        <td class="dbc-cell-table">
          <button type="button" class="dbc-link" data-dbc-table="${escapeHTML(result.entry.name)}" data-dbc-tab="schema">${escapeHTML(result.entry.name)}</button>
          <small>${escapeHTML(result.entry.why)}</small>
        </td>
        <td class="dbc-num">${table && table.rows !== null && table.rows !== undefined ? number(table.rows) : '—'}</td>
        <td>${policy}</td>
        <td>${result.missingColumns.length ? chip('danger', result.missingColumns.join(', ')) : chip('success', 'all present')}</td>
        <td class="dbc-notes">${result.issues.length ? escapeHTML(result.issues.join(' · ')) : '<span class="dbc-muted">—</span>'}</td>
      </tr>`;
    }).join('');
    return `<article class="dbc-feature dbc-feature-${tone}">
      <header class="dbc-feature-head">
        <span class="dbc-feature-icon"><i class="fa-regular ${escapeHTML(feature.icon)}" aria-hidden="true"></i></span>
        <div class="min-w-0">
          <h4 class="dbc-feature-title">${escapeHTML(feature.label)}</h4>
          <p class="dbc-feature-blurb">${escapeHTML(feature.blurb)}</p>
        </div>
        ${chip(tone, label)}
      </header>
      <div class="table-shell"><div class="table-scroll">
        <table class="data-table" style="min-width:700px">
          <thead><tr><th scope="col">Table</th><th scope="col">Rows</th><th scope="col">Policy</th><th scope="col">Fields</th><th scope="col">Notes</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div></div>
    </article>`;
  }

  function activityHtml() {
    const audit = state.snapshot && state.snapshot.audit;
    const trail = (audit && audit.recent) || [];
    const total = (audit && audit.total) || 0;
    if (!audit) {
      return `<div class="dbc-panel" data-dbc-panel>
        ${NC.components.notice('The audit trail comes from public.dashboard_data_audit, which the console migration creates. Until that migration is applied, a write from the Data tab is only as traceable as the audit tables the schema already has.', 'info')}
      </div>`;
    }
    return `<div class="dbc-panel" data-dbc-panel>
      <div class="dbc-toolbar">
        <p class="dbc-toolbar-note">Every row written from the Data tab, newest first: who, which table, and the values before and after. The database function writes this table — a browser cannot add to it.</p>
        <div class="dbc-toolbar-right">
          ${chip('neutral', `${number(total)} recorded`)}
          <button type="button" class="btn btn-sm btn-secondary" data-dbc-reload><i class="fa-regular fa-rotate" aria-hidden="true"></i>Refresh</button>
        </div>
      </div>
      ${trail.length ? `<div class="table-shell"><div class="table-scroll">
        <table class="data-table" style="min-width:820px">
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Table</th><th scope="col">Action</th><th scope="col">Key</th><th scope="col">Values</th></tr></thead>
          <tbody>${trail.map((entry, index) => `<tr>
            <td>${escapeHTML(formatDateTime(entry.created_at))}</td>
            <td>${escapeHTML(entry.actor_name || 'unknown')}</td>
            <td><code>${escapeHTML(entry.table_name)}</code></td>
            <td>${chip(entry.action === 'delete' ? 'danger' : entry.action === 'insert' ? 'success' : 'info', entry.action)}</td>
            <td><code class="dbc-code">${escapeHTML(JSON.stringify(entry.row_key || {}))}</code></td>
            <td><button type="button" class="dbc-link" data-dbc-audit="${index}">before / after</button></td>
          </tr>`).join('')}</tbody>
        </table>
      </div></div>` : NC.components.emptyState({ icon: 'fa-clock-rotate-left', title: 'No changes yet', description: 'Edit a row on the Data tab and it appears here with the values it replaced.' })}
    </div>`;
  }

  // ------------------------------------------------------------ interaction

  function paint() {
    const panel = document.querySelector('[data-dbc-panel]');
    if (!panel) return;
    const tab = panel.dataset.dbcPanel;
    const html = tab === 'activity' ? activityHtml() : architectureHtml();
    const holder = document.createElement('div');
    holder.innerHTML = html;
    const next = holder.firstElementChild;
    if (next) panel.replaceWith(next);
  }

  function render(tab) {
    if (tab !== 'architecture' && tab !== 'activity') return '';
    if (state.snapshot) return tab === 'activity' ? activityHtml() : architectureHtml();
    snapshot().then(() => paint());
    return `<div class="dbc-panel" data-dbc-panel="${tab}">${skeletonHtml()}</div>`;
  }

  function openAudit(index) {
    const trail = (state.snapshot && state.snapshot.audit && state.snapshot.audit.recent) || [];
    const entry = trail[index];
    if (!entry) return;
    NC.components.openModal({
      title: `${entry.action} on ${entry.table_name}`,
      eyebrow: `${entry.actor_name || 'unknown'} · ${formatDateTime(entry.created_at)}`,
      size: 'lg',
      content: `<div class="dbc-diff">
        <div><h4>Before</h4><pre class="dbc-pre">${escapeHTML(JSON.stringify(entry.before_row, null, 2) || 'null')}</pre></div>
        <div><h4>After</h4><pre class="dbc-pre">${escapeHTML(JSON.stringify(entry.after_row, null, 2) || 'null')}</pre></div>
      </div>`,
      footer: '<button type="button" class="btn btn-secondary" data-modal-close>Close</button>'
    });
  }

  // One delegated listener for the whole page: this markup is re-rendered often,
  // and a listener per button would leak with each repaint.
  document.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-dbc-filter]');
    if (filter) { state.filter = filter.dataset.dbcFilter; paint(); return; }
    if (event.target.closest('[data-dbc-reload]')) { reload(); return; }
    const audit = event.target.closest('[data-dbc-audit]');
    if (audit) { openAudit(Number(audit.dataset.dbcAudit)); return; }
    const jump = event.target.closest('[data-dbc-table]');
    if (jump) {
      // Hand the table to the page's own selection, then switch tab.
      window.location.hash = `#/database?table=${encodeURIComponent(jump.dataset.dbcTable)}&tab=${encodeURIComponent(jump.dataset.dbcTab || 'schema')}`;
      if (NC.views.database && NC.views.database.selectTable) NC.views.database.selectTable(jump.dataset.dbcTable, jump.dataset.dbcTab || 'schema');
    }
  });

  NC.dbConsole = Object.freeze({
    tabs: TABS,
    render,
    FEATURES,
    probeFeature,
    featureStatuses,
    unmappedTables,
    reload,
    /** The catalog this tab is reading, for tests and for other pages. */
    catalog: () => tables(),
    source: () => state.source
  });
})(window.NC);
