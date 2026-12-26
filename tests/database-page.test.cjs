'use strict';

/**
 * The Access and Draft tabs of the dashboard's Database page.
 *
 * `database.js` shows the shape of the database; `database-access.js` adds what
 * the migrations say about *permission* — which RLS policy reads a table, which
 * menu key unlocks it, whether a row is hidden by a status value or deleted for
 * real, and what SQL a new column needs. The two files describe the same tables
 * from two generators, so the first test here is the one that matters most: the
 * access map must agree with the schema registry, table for table.
 *
 * No DOM needed: NC.dbAccess.render returns markup strings.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DASH = path.join(__dirname, '..', 'public', 'dashboard', 'assets', 'js');

const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function load(options = {}) {
  const store = {
    console,
    Date,
    JSON,
    Object,
    Array,
    String,
    Number,
    Math,
    RegExp,
    Error,
    URLSearchParams,
    Promise,
    setTimeout,
    window: {},
    localStorage: (() => {
      const items = { ...(options.storage || {}) };
      return { getItem: (k) => (k in items ? items[k] : null), setItem: (k, v) => { items[k] = v; }, items };
    })()
  };
  const NC = store.NC = store.window.NC = {
    utils: { escapeHTML: esc, copyText: () => Promise.resolve(), bytes: (n) => `${n}B`, number: (n) => String(n) },
    auth: { canAccess: (key) => !(options.denied || []).includes(key) },
    components: { emptyState: ({ title }) => `<div class="empty">${title}</div>`, toast: () => {} },
    api: { list: async () => ({ data: [{}], count: 1 }), userMessage: (e, f) => f || e.message },
    views: { database: { refreshTab: () => {} } }
  };
  // Same order as index.html: the registry and the access map, then the tab module.
  for (const file of ['schema-registry.js', 'schema-access.js', 'database-access.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(DASH, file), 'utf8'), store);
  }
  return { NC, registry: NC.schema, access: store.window.NC_SCHEMA_ACCESS, store };
}

test('the access map and the schema registry describe the same tables', () => {
  const { access, registry } = load();
  assert.ok(access && access.tables.length, 'schema-access.js must define window.NC_SCHEMA_ACCESS');
  const tables = registry.tables;
  assert.ok(Array.isArray(tables) && tables.length, 'the registry must list its tables');
  const registryNames = new Set(tables.map((table) => table.name));
  const accessNames = new Set(access.tables.map((entry) => entry.name));

  const onlyRegistry = [...registryNames].filter((name) => !accessNames.has(name));
  const onlyAccess = [...accessNames].filter((name) => !registryNames.has(name));
  assert.deepEqual(onlyRegistry, [], 'every registry table needs a policy record, or the tab shows nothing');
  // Two entries exist only in the access map on purpose: auth.users and
  // storage.objects have no migration in this repository, but the Access tab still
  // has something true to say about them ("owned by Supabase, not exposed over
  // REST"), which is better than the tab going blank when a foreign key points there.
  assert.deepEqual(onlyAccess.sort(), ['objects', 'users'], 'only the Supabase-managed tables may be extra');
  assert.ok(registryNames.has('app_announcements'), '055 must be in the registry, or the page cannot show it');
  // Same tables on both sides, plus the two Supabase-owned ones the registry omits.
  assert.equal(access.tables.length - 2, tables.length, 'the two maps cover the same ground');
  for (const view of tables.filter((table) => table.kind === 'view')) {
    const entry = access.tables.find((item) => item.name === view.name);
    assert.equal(entry.kind, 'view', `${view.name} should be marked a view, so the tab says it is read only`);
    assert.deepEqual(entry.reads.length ? entry.reads : [], entry.reads);
  }
});

test('the Access tab states what the policies really allow', () => {
  const { NC } = load();
  const reports = { name: 'content_reports', columns: [{ name: 'status' }] };
  const html = NC.dbAccess.render('access', reports);
  assert.match(html, /forum/, 'the key that unlocks the report queue is named');
  assert.match(html, /content_reports_dashboard_update/, 'the policy itself is listed');
  assert.match(html, /grant the dashboard update/, 'and says update, not delete');
  assert.doesNotMatch(html, /delete<\/span>/, 'no delete policy exists for reports, and none is claimed');

  // A reply is never deleted: 058 tombstones it.
  const replies = NC.dbAccess.render('access', { name: 'forum_replies', columns: [{ name: 'status' }] });
  assert.match(replies, /Nothing is deleted; the row changes status/);
  assert.match(replies, /Removed/);

  // Dashboard accounts are only reachable through RPCs.
  const users = NC.dbAccess.render('access', { name: 'dashboard_users', columns: [] });
  assert.match(users, /dashboard_save_user\(\)/, 'the function that owns the table is named');
});

test('a missing menu key is shown as the defect it is', () => {
  const { NC, access } = load();
  assert.equal(Array.from(access.ungratable_permissions).join(','), 'announcements', '055 asks for a key nothing grants');
  const html = NC.dbAccess.render('access', { name: 'app_announcements', columns: [] });
  assert.match(html, /is-broken/, 'the key is marked, not printed as if it worked');
});

test('a role without the key is told so before it tries', () => {
  const { NC } = load({ denied: ['forum'] });
  const html = NC.dbAccess.render('access', { name: 'content_reports', columns: [] });
  assert.match(html, /your role lacks “forum”/);
});

test('the Draft tab produces migration SQL, and never claims to run it', () => {
  const { NC } = load();
  const html = NC.dbAccess.render('draft', { name: 'content_reports', columns: [] });
  assert.match(html, /alter table public\.content_reports add column if not exists/, 'the SQL is real');
  assert.match(html, /python3 schema\/build_database_map\.py/, 'and the rebuild step is in it');
  assert.match(html, /no business running DDL/, 'the page says a browser must not run this');
});

test('a kept draft survives a reload and is scoped to its table', () => {
  const first = load();
  const content = fakeContent();
  first.NC.dbAccess.bind('draft', { name: 'content_reports', columns: [] }, content);
  content.set('[data-dba="column"]', 'reviewed_at');
  content.set('[data-dba="notnull"]', '0');
  content.click('[data-dba-keep]');
  const stored = JSON.parse(first.store.localStorage.getItem('nc-schema-drafts-v1'));
  assert.equal(stored[0].column, 'reviewed_at');
  assert.equal(stored[0].table, 'content_reports');

  const again = load({ storage: { 'nc-schema-drafts-v1': JSON.stringify(stored) } });
  const html = again.NC.dbAccess.render('draft', { name: 'content_reports', columns: [] });
  assert.match(html, /reviewed_at/, 'the draft comes back for the same table');
  const other = again.NC.dbAccess.render('draft', { name: 'blogs', columns: [] });
  assert.doesNotMatch(other, /Drafts kept for this table/, "and does not leak onto another table");
});

class Stub {
  constructor(extra = {}) { Object.assign(this, extra); this.listeners = []; }
  addEventListener(type, fn) { this.listeners.push(fn); }
  fire(type = 'input') { this.listeners.forEach((fn) => fn({ target: this, key: undefined })); }
}

/** The smallest DOM the bind() calls need: querySelector/All over a map. */
function fakeContent() {
  const nodes = {
    '[data-dba="column"]': new Stub({ value: '' }),
    '[data-dba="type"]': new Stub({ value: 'timestamptz' }),
    '[data-dba="default"]': new Stub({ value: '' }),
    '[data-dba="doc"]': new Stub({ value: 'when a moderator looked' }),
    '[data-dba="notnull"]': new Stub({ value: '1' }),
    '[data-dba-sql]': new Stub({ textContent: '' }),
    '[data-dba-copy]': new Stub(),
    '[data-dba-keep]': new Stub(),
    '[data-dba-remove="reviewed_at"]': new Stub({ dataset: { dbaRemove: 'reviewed_at' } })
  };
  const api = {
    nodes,
    set(selector, value) { nodes[selector].value = value; },
    click(selector) { nodes[selector].listeners.forEach((fn) => fn({ target: nodes[selector] })); },
    querySelector(selector) { return nodes[selector] || null; },
    querySelectorAll(selector) {
      return selector === '[data-dba]'
        ? Object.entries(nodes).filter(([key]) => key.startsWith('[data-dba="')).map(([, value]) => value)
        : selector === '[data-dba-remove]' ? [nodes['[data-dba-remove="reviewed_at"]']] : [];
    }
  };
  return api;
}
