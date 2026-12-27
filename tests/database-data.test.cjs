'use strict';

/**
 * database-data.js — the part of the Data tab that decides what a CSV means,
 * what a typed value becomes, and how a batch reports itself.
 *
 * These are the functions where a quiet mistake costs real rows: a parser that
 * swallows a quoted comma turns three columns into four, a coercion that reads
 * "" as an empty string instead of null writes "" over a timestamp, and an
 * import that treats a row with a blank key as an update overwrites the wrong
 * record. All of them are pure, so they are tested directly instead of through
 * a browser.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS_DIR = path.join(__dirname, '..', 'public', 'dashboard', 'assets', 'js');

function loadData(calls) {
  const apiCalls = calls || [];
  const noop = () => {};
  const NC = {
    utils: { escapeHTML: (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) },
    components: { toast: noop, notice: (text) => `<div>${text}</div>`, openModal: () => ({ element: { querySelector: () => null, querySelectorAll: () => [] }, close: noop }) },
    api: {
      rpc: async (name, args) => { apiCalls.push({ name, args }); return apiCalls.reply ? apiCalls.reply(name, args) : {}; },
      userMessage: (error, fallback) => (error && error.message) || fallback
    },
    views: {}
  };
  const sandbox = {
    window: { NC, location: { hash: '' }, setTimeout: noop, clearTimeout: noop },
    document: { createElement: () => ({ click: noop, remove: noop }), body: { appendChild: noop } },
    Blob: function Blob() {},
    URL: { createObjectURL: () => 'blob:', revokeObjectURL: noop },
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(JS_DIR, 'database-data.js'), 'utf8'), sandbox, { filename: 'database-data.js' });
  return { data: sandbox.window.NC.dbData, apiCalls };
}

const honesty = loadData().data;

/** A table shaped like the page's own metadata for comments. */
const COMMENTS = {
  name: 'comments',
  columns: [
    { name: 'id', type: 'uuid', nullable: false, pk: true, default: 'gen_random_uuid()' },
    { name: 'name', type: 'text', nullable: false, editable: true },
    { name: 'content', type: 'text', nullable: false, editable: true },
    { name: 'status', type: 'text', nullable: true, default: "'Publish'", editable: true },
    { name: 'is_flagged', type: 'boolean', nullable: true, editable: true },
    { name: 'created_at', type: 'timestamptz', nullable: false, default: 'now()', editable: true },
    { name: 'tags', type: 'text[]', nullable: true, editable: true }
  ]
};

// ------------------------------------------------------------------- reading

test('a quoted field keeps its comma, its quotes and its newline', () => {
  const csv = 'id,note\n1,"one, two"\n2,"he said ""no"""\n3,"line one\nline two"\n';
  const parsed = honesty.parseCsv(csv);
  assert.deepEqual([...parsed.headers], ['id', 'note']);
  assert.equal(parsed.records.length, 3);
  assert.equal(parsed.records[0].note, 'one, two');
  assert.equal(parsed.records[1].note, 'he said "no"');
  assert.equal(parsed.records[2].note, 'line one\nline two');
});

test('a CRLF export, a BOM and a trailing newline all read cleanly', () => {
  const parsed = honesty.parseCsv('\uFEFFa,b\r\n1,2\r\n3,4\r\n');
  assert.deepEqual([...parsed.headers], ['a', 'b']);
  assert.equal(parsed.records.length, 2, 'the empty line after the last newline is not a row');
  assert.equal(parsed.records[1].b, '4');
});

test('an empty file is an empty import, not a crash', () => {
  const parsed = honesty.parseCsv('');
  assert.deepEqual([...parsed.headers], []);
  assert.deepEqual([...parsed.records], []);
});

test('a value becomes the type its column speaks', () => {
  assert.equal(honesty.coerce('yes', { name: 'is_flagged', type: 'boolean' }).value, true);
  assert.equal(honesty.coerce('0', { name: 'is_flagged', type: 'boolean' }).value, false);
  assert.equal(honesty.coerce('maybe', { name: 'is_flagged', type: 'boolean' }).ok, false);
  assert.equal(honesty.coerce('1,234', { name: 'n', type: 'integer' }).value, 1234);
  assert.equal(honesty.coerce('twelve', { name: 'n', type: 'integer' }).ok, false);
  assert.deepEqual(copy(honesty.coerce('{"a":1}', { name: 'j', type: 'jsonb' }).value), { a: 1 });
  assert.deepEqual(copy(honesty.coerce('[1,2]', { name: 't', type: 'text[]' }).value), [1, 2]);
  assert.deepEqual(copy(honesty.coerce('one, two', { name: 't', type: 'text[]' }).value), ['one', 'two']);
  assert.equal(honesty.coerce('not-a-uuid', { name: 'id', type: 'uuid' }).ok, false);
  assert.equal(honesty.coerce('6f2c1a6e-0f4c-4a1f-9d5f-2b1a7c3e8d90', { name: 'id', type: 'uuid' }).ok, true);
  assert.equal(honesty.coerce('2026-12-16', { name: 'd', type: 'date' }).value, '2026-12-16');
  assert.equal(honesty.coerce('16/12/2026 nonsense', { name: 'd', type: 'date' }).ok, false);
});

test('an empty cell is null where null is allowed, and an error where it is not', () => {
  assert.equal(honesty.coerce('', { name: 'status', type: 'text', nullable: true }).value, null);
  const required = honesty.coerce('', { name: 'content', type: 'text', nullable: false });
  assert.equal(required.ok, false);
  assert.match(required.error, /content cannot be empty/);
  // A NOT NULL column that has a default can be left out; it is not an error.
  assert.equal(honesty.coerce('', { name: 'created_at', type: 'timestamptz', nullable: false, default: 'now()' }).value, null);
});

function copy(value) {
  // Values built inside the VM carry that context's prototypes.
  return JSON.parse(JSON.stringify(value));
}

test('a key identifies a row, and two rows never share one', () => {
  const table = { columns: COMMENTS.columns };
  const row = { id: 'a', name: 'x' };
  assert.equal(honesty.selectionKey(table, row), honesty.selectionKey(table, { id: 'a', name: 'y' }));
  assert.notEqual(honesty.selectionKey(table, row), honesty.selectionKey(table, { id: 'b' }));
  assert.deepEqual(copy(honesty.keyOf(table, row)), { id: 'a' });
  assert.deepEqual(copy(honesty.keyColumns(table)), ['id']);
});

// ----------------------------------------------------------------- importing

test('a row with a key updates, a row without one inserts', () => {
  const plan = honesty.planImport(COMMENTS, honesty.parseCsv(
    'id,name,content\n6f2c1a6e-0f4c-4a1f-9d5f-2b1a7c3e8d90,Surajit,first\n,Nabil,second\n'
  ));
  assert.equal(plan.summary.updates, 1);
  assert.equal(plan.summary.inserts, 1);
  assert.equal(plan.summary.errors, 0);
  assert.equal(plan.updates[0].line, 2);
  assert.equal(plan.inserts[0].line, 3);
  assert.equal(plan.inserts[0].values.name, 'Nabil');
});

test('the line numbers point at the spreadsheet, not at the array', () => {
  const plan = honesty.planImport(COMMENTS, honesty.parseCsv('name,content\nSurajit,\n'));
  assert.equal(plan.errors.length, 1);
  assert.equal(plan.errors[0].line, 2, 'the header is line 1, so the first record is line 2');
  assert.match(plan.errors[0].message, /content cannot be empty/);
});

test('a header that is not a column is named, not silently dropped', () => {
  const plan = honesty.planImport(COMMENTS, honesty.parseCsv('name,content,colour\nA,B,red\n'));
  assert.deepEqual(copy(plan.ignoredHeaders), ['colour']);
  assert.deepEqual(copy(plan.mappedHeaders), ['name', 'content']);
  assert.equal(plan.summary.inserts, 1, 'a stray column must not stop the row that is readable');
});

test('a header only has to differ in case and spacing to match', () => {
  const plan = honesty.planImport(COMMENTS, honesty.parseCsv('Name,CONTENT\nA,B\n'));
  assert.equal(plan.summary.inserts, 1);
  assert.deepEqual(copy(plan.ignoredHeaders), []);
});

test('the same key twice in one file is refused, and both lines are named', () => {
  const key = '6f2c1a6e-0f4c-4a1f-9d5f-2b1a7c3e8d90';
  const plan = honesty.planImport(COMMENTS, honesty.parseCsv(`id,name,content\n${key},A,one\n${key},B,two\n`));
  assert.equal(plan.summary.updates, 1);
  assert.equal(plan.summary.errors, 1);
  assert.match(plan.errors[0].message, /appears again on line 2/);
});

test('an insert missing a required column is refused before it reaches the database', () => {
  const plan = honesty.planImport(COMMENTS, honesty.parseCsv('name\nSurajit\n'));
  assert.equal(plan.summary.inserts, 0);
  assert.equal(plan.summary.errors, 1);
  assert.match(plan.errors[0].message, /needs content/);
});

test('duplicating a row leaves the primary key behind', () => {
  const payload = honesty.duplicatePayload(COMMENTS, {
    id: '6f2c1a6e-0f4c-4a1f-9d5f-2b1a7c3e8d90', name: 'A', content: 'B', status: 'Publish'
  });
  assert.equal(payload.values.id, undefined, 'a copy without a new key would collide with the original');
  assert.equal(payload.values.name, 'A');
  assert.deepEqual(copy(payload.missingRequired), []);
});

// ------------------------------------------------------------ csv round-trip

test('exporting and re-importing a row gives the same row back', () => {
  const rows = [{ id: 'a', note: 'one, two', body: 'he said "no"\nand left' }];
  const csv = honesty.toCsv([{ name: 'id' }, { name: 'note' }, { name: 'body' }], rows);
  const parsed = honesty.parseCsv(csv);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].note, 'one, two');
  assert.equal(parsed.records[0].body, 'he said "no"\nand left');
});

test('the batch size is capped by the caller, not by luck', () => {
  assert.deepEqual(copy(honesty.chunk([1, 2, 3, 4, 5], 2)).map((part) => part.length), [2, 2, 1]);
});

// --------------------------------------------------------------- batch write

test('a batch reports what the server said, per row', async () => {
  const { data, apiCalls } = loadData();
  apiCalls.reply = () => ({
    summary: { ok: 2, failed: 1, total: 3 },
    results: [
      { line: 1, ok: true },
      { line: 2, ok: false, error: 'unique violation', sqlstate: '23505' },
      { line: 3, ok: true }
    ]
  });
  const outcome = await data.writeRows({ name: 'comments' }, 'update', [
    { key: { id: 1 }, values: { status: 'x' }, line: 11 },
    { key: { id: 2 }, values: { status: 'x' }, line: 12 },
    { key: { id: 3 }, values: { status: 'x' }, line: 13 }
  ]);
  assert.equal(outcome.ok, 2);
  assert.equal(outcome.failed, 1);
  assert.equal(apiCalls[0].name, 'dashboard_rows_write', 'the batch door is used when it exists');
  assert.equal(apiCalls[0].args.p_rows.length, 3);
  assert.equal(outcome.results[1].line, 12, 'the failure is reported against the line the person can see');
});

test('without the batch function the rows still land one at a time', async () => {
  const { data, apiCalls } = loadData();
  let call = 0;
  apiCalls.reply = (name) => {
    if (name === 'dashboard_rows_write') {
      const error = new Error('Could not find the function');
      error.code = 'PGRST202';
      throw error;
    }
    call += 1;
    if (call === 2) throw new Error('this row was refused');
    return { ok: true };
  };
  const outcome = await data.writeRows({ name: 'comments' }, 'delete', [
    { key: { id: 1 }, values: {}, line: 5 },
    { key: { id: 2 }, values: {}, line: 6 }
  ]);
  assert.equal(outcome.ok, 1);
  assert.equal(outcome.failed, 1);
  assert.equal(outcome.results[1].line, 6);
  assert.match(outcome.results[1].error, /refused/);
  assert.equal(apiCalls.filter((entry) => entry.name === 'dashboard_row_write').length, 2);
});

test('a real error is not mistaken for a missing function', async () => {
  const { data, apiCalls } = loadData();
  apiCalls.reply = () => { const error = new Error('permission denied'); error.code = '42501'; throw error; };
  await assert.rejects(() => data.writeRows({ name: 'comments' }, 'update', [{ key: { id: 1 }, values: {} }]), /permission denied/);
});

// -------------------------------------------------------------------- the bar

test('the bulk bar only offers what the table allows', () => {
  assert.equal(honesty.bulkBarHtml({ count: 0 }), '');
  const editable = honesty.bulkBarHtml({ count: 3, editable: true });
  assert.match(editable, /3<\/strong> selected/);
  assert.match(editable, /data-dbd-bulk-delete/);
  assert.match(editable, /data-dbd-bulk-edit/);
  const readOnly = honesty.bulkBarHtml({ count: 3, editable: false });
  assert.doesNotMatch(readOnly, /data-dbd-bulk-delete/);
  assert.match(readOnly, /data-dbd-bulk-export/, 'a read-only table can still be exported');
});

// ------------------------------------------------------------------- wiring

test('the Data tab reads through the door, so the locked tables are readable', () => {
  const source = fs.readFileSync(path.join(JS_DIR, 'database.js'), 'utf8');
  assert.match(source, /NC\.api\.rpc\('dashboard_table_rows'/, 'rows must come from the RPC, not a REST select');
  assert.match(source, /p_filters: filters/, 'the exact-match filter has to reach the server');
  assert.match(source, /p_search: query/, 'search has to reach the whole table, not the loaded page');
  assert.match(source, /async function loadRowsThroughRest/, 'a database without the migrations keeps the old path');
  assert.match(source, /data-db-select/, 'the grid needs a selection column');
  assert.match(source, /NC\.dbData\.bulkBarHtml/);
  assert.match(source, /NC\.dbData\??\.openImport/);
  assert.match(source, /NC\.dbData\.bindBulk/);
  assert.match(source, /data-db-fk-table/, 'a foreign key value has to be followable');
  assert.match(source, /readOnlyTable/, 'the auth tables have to be flagged read-only');
});

test('the data module is loaded by the page', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'dashboard', 'index.html'), 'utf8');
  assert.match(html, /assets\/js\/database-data\.js\?v=/);
  assert.match(html, /assets\/css\/styles\.css\?v=/);
});
