'use strict';

/**
 * Architecture and Activity — the two tabs `database-console.js` adds to the
 * Database page — plus the three seams it is wired into.
 *
 * The important test is the third one: FEATURES claims that "block a user"
 * needs user_blocks(blocker_id, blocked_id) and that "report content" needs
 * content_reports(…). Those claims are only worth making if something checks
 * them, so `catalog.fixture.json` holds a dump of the production schema and the
 * probe runs against it here. A migration that renames a column fails this test
 * before it fails a reader's tap.
 *
 * Refresh the fixture with:
 *
 *   select c.relname as name, c.relrowsecurity as rls,
 *          (select count(*) from pg_policy p where p.polrelid = c.oid) as policies,
 *          coalesce(s.n_live_tup, 0) as rows,
 *          string_agg(a.attname, ',' order by a.attnum) as cols
 *   from pg_class c
 *   join pg_namespace n on n.oid = c.relnamespace
 *   left join pg_stat_user_tables s on s.relid = c.oid
 *   join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
 *   where n.nspname = 'public' and c.relkind = 'r'
 *   group by c.oid, c.relname, c.relrowsecurity, s.n_live_tup
 *   order by c.relname;
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '..', 'public', 'dashboard', 'assets', 'js');
const CATALOG = JSON.parse(fs.readFileSync(path.join(__dirname, 'catalog.fixture.json'), 'utf8'));

/** Loads database-console.js in a bare context; it touches the DOM only to paint. */
function loadConsole() {
  const noop = () => {};
  const element = () => ({
    dataset: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop,
    addEventListener: noop, replaceWith: noop, querySelector: () => null, closest: () => null,
    innerHTML: '', firstElementChild: null
  });
  const NC = {
    utils: {
      escapeHTML: (value) => String(value ?? ''),
      formatDateTime: (value) => String(value ?? ''),
      number: (value) => String(value ?? ''),
      debounce: (fn) => fn,
      setButtonLoading: noop,
      copyText: noop
    },
    components: {
      notice: (message) => `<div class="notice">${message}</div>`,
      emptyState: (options) => `<div class="empty">${options.title || ''}</div>`,
      openModal: noop,
      toast: noop,
      confirm: () => Promise.resolve(true)
    },
    api: { rpc: async () => ({ tables: [], audit: { recent: [], total: 0 } }) },
    views: {},
    schema: null
  };
  const sandbox = {
    window: { NC, location: { hash: '' } },
    document: { addEventListener: noop, querySelector: () => null, createElement: () => element() },
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(JS, 'database-console.js'), 'utf8'), sandbox, { filename: 'database-console.js' });
  return sandbox.window.NC;
}

/** The fixture in the shape the probe expects (policies as a list, columns as objects). */
const asTables = CATALOG.map((table) => ({
  name: table.name,
  rls: table.rls,
  rows: table.rows,
  policies: Array.from({ length: table.policies }, (_, index) => ({ name: `p${index}` })),
  columns: table.cols.split(',').filter(Boolean).map((name) => ({ name }))
}));

const NC = loadConsole();
const statuses = NC.dbConsole.featureStatuses(asTables);

test('the page gains two tabs, and they are named', () => {
  // Arrays built inside the VM context carry that context's Array.prototype, so
  // copy them into this realm before comparing.
  assert.deepEqual([...NC.dbConsole.tabs].map((tab) => tab.id), ['architecture', 'activity']);
  NC.dbConsole.tabs.forEach((tab) => {
    assert.ok(tab.label && tab.icon, `${tab.id} needs a label and an icon`);
  });
});

test('a tab renders markup before its data has arrived', () => {
  const architecture = NC.dbConsole.render('architecture');
  assert.match(architecture, /data-dbc-panel="architecture"/);
  const activity = NC.dbConsole.render('activity');
  assert.match(activity, /data-dbc-panel="activity"/);
  assert.equal(NC.dbConsole.render('data'), '', 'the page owns the other tabs');
});

test('every table a feature names exists in the database', () => {
  const missing = [];
  statuses.forEach(({ feature, results }) => {
    results.forEach((result) => {
      if (!result.table) missing.push(`${feature.id} → ${result.entry.name}`);
    });
  });
  assert.deepEqual(missing, [], 'a feature points at a table that is not there');
});

test('every field a feature cannot work without is still there', () => {
  const missing = [];
  statuses.forEach(({ feature, results }) => {
    results.forEach((result) => {
      result.missingColumns.forEach((column) => missing.push(`${feature.id} → ${result.entry.name}.${column}`));
    });
  });
  assert.deepEqual(missing, [], 'a feature depends on a field that has been renamed or dropped');
});

test('the probe can fail: a renamed field is reported, not swallowed', () => {
  // The same catalog with authors.title removed, which is what a careless
  // migration would do — the byline would still render, from an empty string.
  const broken = asTables.map((table) => (table.name === 'authors'
    ? { ...table, columns: table.columns.filter((column) => column.name !== 'title') }
    : table));
  const articles = NC.dbConsole.featureStatuses(broken).find((status) => status.feature.id === 'articles');
  assert.equal(articles.status, 'danger');
  assert.deepEqual([...articles.results.find((result) => result.entry.name === 'authors').missingColumns], ['title']);
});

test('the tables behind a reader-facing feature are guarded by a policy', () => {
  const unguarded = [];
  statuses.forEach(({ feature, results }) => {
    results.forEach((result) => {
      if (!result.table || result.table.name.startsWith('dashboard_')) return;
      if (!result.table.rls || !result.table.policies.length) unguarded.push(`${feature.id} → ${result.entry.name}`);
    });
  });
  // Service-role only on purpose: written by a SECURITY DEFINER RPC, read through
  // a view, or kept for the dashboard alone. Listed so a change is a decision.
  const known = [
    'account-moderation → moderation_account_events',
    'account-moderation → moderation_appeals',
    'account-moderation → moderation_appeal_audit',
    'account-moderation → moderation_policy_categories',
    'account-moderation → moderation_policy_audit',
    'account-moderation → moderation_evidence_access_audit',
    'report-content → moderation_report_evidence',
    'library → reader_book_submissions',
    'reader-accounts → reader_activity',
    'engagement → content_views'
  ];
  assert.deepEqual(unguarded.filter((entry) => !known.includes(entry)), [], 'a reader-facing table lost its policy');
});

test('every table in the schema is claimed by a feature', () => {
  const orphans = NC.dbConsole.unmappedTables(asTables).map((table) => table.name);
  assert.deepEqual(orphans, [], `tables with no feature: ${orphans.join(', ')}`);
});

test('the console is wired into the page, in all three places it has to be', () => {
  const source = fs.readFileSync(path.join(JS, 'database.js'), 'utf8');
  // 1. the tab bar
  assert.match(source, /\.concat\(\(NC\.dbConsole\?\.tabs \|\| \[\]\)\.map\(\(tab\) => \[tab\.id, tab\.icon, tab\.label\]\)\)/);
  // 2. the router: the URL may name either tab
  assert.match(source, /const known = \['data', 'schema', 'diagram'\]\s*\n?\s*\.concat\(\(NC\.dbAccess\?\.tabs \|\| \[\]\)\.map\(\(tab\) => tab\.id\)\)\s*\n?\s*\.concat\(\(NC\.dbConsole\?\.tabs \|\| \[\]\)\.map\(\(tab\) => tab\.id\)\);/);
  // 3. the panel body
  assert.match(source, /\|\| NC\.dbConsole\?\.render\(activeTab, activeTable\)/);
});

test('every write on the page goes through the audited, validated RPC', () => {
  const source = fs.readFileSync(path.join(JS, 'database.js'), 'utf8');
  assert.match(source, /NC\.api\.rpc\('dashboard_row_write'/, 'writes must call dashboard_row_write');
  ['update', 'insert', 'delete'].forEach((action) => {
    const pattern = new RegExp(`writeThroughConsole\\('${action}'`);
    assert.match(source, pattern, `the ${action} path must be routed through the console RPC`);
  });
  // A raw PATCH that skips the RPC silently loses the audit record, so it may
  // only exist as the fallback for a database without the migration.
  const patches = (source.match(/method: 'PATCH'/g) || []).length;
  const deletes = (source.match(/method: 'DELETE'/g) || []).length;
  assert.equal(patches, 1, 'exactly one PATCH — the fallback');
  assert.equal(deletes, 1, 'exactly one DELETE — the fallback');
  assert.match(source, /PGRST202/, 'the fallback has to be recognised as a missing function, not any error');
});

test('the page says what it now guarantees', () => {
  const source = fs.readFileSync(path.join(JS, 'database.js'), 'utf8');
  assert.match(source, /copied to Activity with its values before and after/);
});
