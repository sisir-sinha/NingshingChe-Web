/**
 * The Data tab's second half: choosing many rows at once, importing a file,
 * duplicating a row, and the batch write that carries them out.
 *
 * Why this is its own file rather than more of database.js: everything here is
 * either a pure function over strings (parse a CSV, coerce a field, work out
 * which rows are inserts and which are updates) or a dialog that only needs the
 * table's column metadata and a callback to reload. None of it needs the page's
 * DOM. That makes it the one part of this screen that can be tested properly
 * with `node --test`, and tests/database-data.test.cjs does exactly that.
 *
 * The rules it enforces, so the person importing does not have to:
 *
 *   - a CSV field is coerced to the column's type before it is sent, in the
 *     language the column speaks: "yes" is true, "" on a nullable column is
 *     null, "" on a NOT NULL column with no default is an error on that line,
 *     "[1,2]" is an array, and a value that cannot be read is reported against
 *     its line number instead of being silently dropped;
 *   - a row whose primary key is fully present updates that row, a row without
 *     one inserts, which is the convention every CSV importer uses and the one
 *     that makes a re-upload idempotent;
 *   - one bad row never takes the batch with it: the server reports per row,
 *     and the summary says how many landed;
 *   - every write still goes through dashboard_row_write / dashboard_rows_write,
 *     so it is validated and audited exactly like a single-cell edit.
 *
 * Nothing here touches schema. It writes rows, and only rows.
 */
window.NC = window.NC || {};
(function (NC) {
  'use strict';

  /** The server takes up to 500 rows per call; going smaller keeps the progress visible. */
  const MAX_BATCH = 200;
  const PREVIEW_ROWS = 8;

  // ------------------------------------------------------------------ types

  /**
   * Same families the grid uses, so a field behaves the same whether it is
   * edited in a cell or imported from a file.
   */
  function typeOf(column) {
    const type = String(column && column.type ? column.type : 'text').toLowerCase();
    if (type.includes('bool')) return 'boolean';
    if (type.includes('int') || type.includes('numeric') || type.includes('decimal')
      || type.includes('real') || type.includes('double')) return 'number';
    if (type.includes('json')) return 'json';
    if (type.endsWith('[]') || type.includes('array')) return 'array';
    if (type.includes('timestamptz') || type.includes('timestamp')) return 'datetime';
    if (type === 'date') return 'date';
    if (type.includes('uuid')) return 'uuid';
    return 'text';
  }

  /**
   * RFC 4180, which is what Excel and Google Sheets actually write: quoted
   * fields may hold commas, quotes ("") and newlines; CRLF and LF both end a
   * record; a BOM is stripped. Blank trailing lines are dropped — a CSV that
   * ends in a newline should not import one empty row.
   */
  function parseCsv(text) {
    const clean = String(text === null || text === undefined ? '' : text).replace(/^\uFEFF/, '');
    const records = [];
    let field = '';
    let row = [];
    let quoted = false;

    for (let index = 0; index < clean.length; index += 1) {
      const character = clean[index];
      if (quoted) {
        if (character === '"') {
          if (clean[index + 1] === '"') { field += '"'; index += 1; }
          else quoted = false;
        } else {
          field += character;
        }
      } else if (character === '"') {
        quoted = true;
      } else if (character === ',') {
        row.push(field);
        field = '';
      } else if (character === '\n') {
        row.push(field);
        records.push(row);
        row = [];
        field = '';
      } else if (character !== '\r') {
        field += character;
      }
    }
    if (field !== '' || row.length) {
      row.push(field);
      records.push(row);
    }
    while (records.length && records[records.length - 1].every((value) => String(value).trim() === '')) {
      records.pop();
    }
    if (!records.length) return { headers: [], records: [] };

    const headers = records[0].map((header) => String(header).trim());
    const rows = records.slice(1).map((values) => {
      const record = {};
      headers.forEach((header, index) => {
        if (!header) return;
        record[header] = String(values[index] === undefined ? '' : values[index]).trim();
      });
      return record;
    });
    return { headers: headers.filter(Boolean), records: rows };
  }

  /** Turns one CSV cell into the value the column holds, or says why it cannot. */
  function coerce(value, column) {
    const name = (column && column.name) || 'this field';
    const family = typeOf(column);
    const raw = value === null || value === undefined ? '' : String(value);

    if (raw.trim() === '') {
      if (column && column.nullable === false && !column.default) {
        return { ok: false, error: `${name} cannot be empty` };
      }
      return { ok: true, value: null };
    }
    const trimmed = raw.trim();

    if (family === 'boolean') {
      const lowered = trimmed.toLowerCase();
      if (['true', 't', 'yes', 'y', '1'].includes(lowered)) return { ok: true, value: true };
      if (['false', 'f', 'no', 'n', '0'].includes(lowered)) return { ok: true, value: false };
      return { ok: false, error: `${name} needs true or false, not "${trimmed}"` };
    }
    if (family === 'number') {
      const parsed = Number(trimmed.replace(/,/g, ''));
      if (!Number.isFinite(parsed)) return { ok: false, error: `${name} needs a number, not "${trimmed}"` };
      return { ok: true, value: parsed };
    }
    if (family === 'json') {
      try { return { ok: true, value: JSON.parse(trimmed) }; } catch (_) {
        return { ok: false, error: `${name} needs JSON, and this does not parse: ${trimmed.slice(0, 40)}` };
      }
    }
    if (family === 'array') {
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) return { ok: true, value: parsed };
          return { ok: false, error: `${name} needs an array` };
        } catch (_) {
          return { ok: false, error: `${name} needs an array, and this does not parse: ${trimmed.slice(0, 40)}` };
        }
      }
      // `one, two` is how a person writes a list in a single cell.
      return { ok: true, value: trimmed.split(',').map((item) => item.trim()).filter((item) => item !== '') };
    }
    if (family === 'datetime' || family === 'date') {
      if (Number.isNaN(Date.parse(trimmed))) return { ok: false, error: `${name} needs a date, not "${trimmed}"` };
      return { ok: true, value: trimmed };
    }
    if (family === 'uuid') {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
        return { ok: false, error: `${name} needs a uuid, not "${trimmed}"` };
      }
      return { ok: true, value: trimmed };
    }
    return { ok: true, value: raw };
  }

  // ------------------------------------------------------------------- keys

  function keyColumns(table) {
    if (table && Array.isArray(table.pk) && table.pk.length) return table.pk;
    return (table && table.columns ? table.columns : []).filter((column) => column.pk).map((column) => column.name);
  }

  /** The primary key of a row as an object — what the write RPC identifies it by. */
  function keyOf(table, row) {
    const key = {};
    keyColumns(table).forEach((name) => { key[name] = row ? row[name] : null; });
    return key;
  }

  /** A stable identity for a row, so selection survives a re-render. */
  function selectionKey(table, row) {
    const names = keyColumns(table);
    if (!names.length) {
      try { return JSON.stringify(row); } catch (_) { return String(Math.random()); }
    }
    return JSON.stringify(names.map((name) => (row && row[name] !== undefined && row[name] !== null ? String(row[name]) : null)));
  }

  function hasKey(table, values) {
    const names = keyColumns(table);
    if (!names.length) return false;
    return names.every((name) => values[name] !== undefined && values[name] !== null && values[name] !== '');
  }

  function isReadOnlyColumn(column) {
    return column.editable === false;
  }

  /** Columns a person can type into for a new row. */
  function insertableColumns(table) {
    return (table.columns || []).filter((column) => !isReadOnlyColumn(column) && !column.pk);
  }

  // ----------------------------------------------------------------- import

  function normalizeHeader(header) {
    return String(header || '').trim().toLowerCase().replace(/\s+/g, '_');
  }

  /**
   * Works out what an uploaded file would do, without doing it.
   *
   * Returns inserts, updates and the lines that cannot be read, each with a
   * reason and the line number a person can look at in their spreadsheet (the
   * header is line 1, so the first record is line 2).
   */
  function planImport(table, parsed) {
    const columns = (table && table.columns) || [];
    const byHeader = new Map();
    const ignoredHeaders = [];
    parsed.headers.forEach((header) => {
      const match = columns.find((column) => normalizeHeader(column.name) === normalizeHeader(header));
      if (match) byHeader.set(header, match);
      else ignoredHeaders.push(header);
    });

    const inserts = [];
    const updates = [];
    const errors = [];
    const seenKeys = new Map();

    parsed.records.forEach((record, index) => {
      const line = index + 2;
      const values = {};
      const rowErrors = [];

      byHeader.forEach((column, header) => {
        const result = coerce(record[header], column);
        if (!result.ok) { rowErrors.push(result.error); return; }
        if (result.value === null) return;
        values[column.name] = result.value;
      });

      if (rowErrors.length) {
        errors.push({ line, message: rowErrors.join('; '), record });
        return;
      }
      if (!Object.keys(values).length) {
        errors.push({ line, message: 'no recognised columns on this line', record });
        return;
      }

      if (hasKey(table, values)) {
        const key = {};
        keyColumns(table).forEach((name) => { key[name] = values[name]; });
        const fingerprint = JSON.stringify(key);
        if (seenKeys.has(fingerprint)) {
          errors.push({ line, message: `the same key appears again on line ${seenKeys.get(fingerprint)}`, record });
          return;
        }
        seenKeys.set(fingerprint, line);
        updates.push({ line, key, values });
        return;
      }

      const missing = columns
        .filter((column) => column.nullable === false && !column.default && !column.pk)
        .filter((column) => values[column.name] === undefined)
        .map((column) => column.name);
      if (missing.length) {
        errors.push({ line, message: `needs ${missing.join(', ')}`, record });
        return;
      }
      inserts.push({ line, values });
    });

    return {
      inserts,
      updates,
      errors,
      ignoredHeaders,
      mappedHeaders: [...byHeader.keys()],
      summary: {
        inserts: inserts.length,
        updates: updates.length,
        errors: errors.length,
        total: parsed.records.length
      }
    };
  }

  /** A row copied without its primary key — what "duplicate" sends as an insert. */
  function duplicatePayload(table, row) {
    const keyNames = keyColumns(table);
    const values = {};
    (table.columns || []).forEach((column) => {
      if (keyNames.includes(column.name)) return;
      if (isReadOnlyColumn(column)) return;
      const value = row[column.name];
      if (value === undefined) return;
      values[column.name] = value;
    });
    const stillRequired = (table.columns || [])
      .filter((column) => column.nullable === false && !column.default && !column.pk)
      .filter((column) => values[column.name] === undefined)
      .map((column) => column.name);
    return { values, missingRequired: stillRequired };
  }

  // -------------------------------------------------------------------- CSV

  function csvCell(value) {
    if (value === null || value === undefined) return '';
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function toCsv(columns, rows) {
    const names = columns.map((column) => (typeof column === 'string' ? column : column.name));
    const header = names.map(csvCell).join(',');
    const body = rows.map((row) => names.map((name) => csvCell(row[name])).join(',')).join('\n');
    return body ? `${header}\n${body}` : header;
  }

  function chunk(list, size) {
    const size_ = Math.max(1, size || MAX_BATCH);
    const out = [];
    for (let index = 0; index < list.length; index += size_) out.push(list.slice(index, index + size_));
    return out;
  }

  function download(name, text, type = 'text/csv;charset=utf-8') {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ----------------------------------------------------------------- writes

  function isMissingFunction(error) {
    return Boolean(error) && (error.code === 'PGRST202' || error.status === 404);
  }

  /**
   * Writes a batch, and reports per row.
   *
   * `dashboard_rows_write` answers with one entry per row so a unique violation
   * on line 12 does not hide the 39 rows that landed. On a database that has
   * not run 2026-12-16_dashboard_data_tools.sql the function is missing and the
   * rows are written one at a time through the older door instead — slower, and
   * an error there stops at the first failure, which the summary says.
   */
  async function writeRows(table, action, items) {
    const results = [];
    let ok = 0;
    let failed = 0;

    for (const batch of chunk(items, MAX_BATCH)) {
      let payload;
      try {
        payload = await NC.api.rpc('dashboard_rows_write', {
          p_table: table.name,
          p_action: action,
          p_rows: batch
        });
      } catch (error) {
        if (!isMissingFunction(error)) throw error;
        NC.components.toast('Writing one row at a time: the batch function is not installed yet. Run supabase/2026-12-16_dashboard_data_tools.sql.', 'warning', { duration: 9000 });
        for (const item of batch) {
          try {
            await NC.api.rpc('dashboard_row_write', {
              p_table: table.name, p_action: action, p_key: item.key || {}, p_values: item.values || {}
            });
            ok += 1;
            results.push({ ok: true, key: item.key || {}, line: item.line });
          } catch (rowError) {
            failed += 1;
            results.push({ ok: false, key: item.key || {}, line: item.line, error: NC.api.userMessage(rowError, 'This row was refused.'), sqlstate: rowError && rowError.code });
          }
        }
        continue;
      }
      const batchResults = (payload && payload.results) || [];
      batchResults.forEach((result) => {
        results.push({ ...result, line: batch[result.line - 1] ? batch[result.line - 1].line : result.line });
      });
      ok += (payload && payload.summary && payload.summary.ok) || 0;
      failed += (payload && payload.summary && payload.summary.failed) || 0;
    }
    return { ok, failed, results };
  }

  // -------------------------------------------------------------------- UI

  function escapeHTML(value) {
    return NC.utils && NC.utils.escapeHTML ? NC.utils.escapeHTML(value) : String(value === null || value === undefined ? '' : value);
  }

  function bulkBarHtml({ count = 0, editable = true } = {}) {
    if (!count) return '';
    return `
      <div class="dbd-bulk" role="region" aria-label="Actions for the selected rows">
        <span class="dbd-bulk-count"><i class="fa-regular fa-square-check" aria-hidden="true"></i><strong>${count}</strong> selected</span>
        <span class="dbd-bulk-actions">
          ${editable ? `
            <button type="button" class="btn btn-secondary btn-sm" data-dbd-bulk-edit><i class="fa-regular fa-pen-to-square" aria-hidden="true"></i>Set a field</button>
            <button type="button" class="btn btn-secondary btn-sm" data-dbd-bulk-duplicate><i class="fa-regular fa-clone" aria-hidden="true"></i>Duplicate</button>
            <button type="button" class="btn btn-danger btn-sm" data-dbd-bulk-delete><i class="fa-regular fa-trash" aria-hidden="true"></i>Delete</button>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" data-dbd-bulk-export><i class="fa-regular fa-download" aria-hidden="true"></i>Export</button>
          <button type="button" class="btn btn-ghost btn-sm" data-dbd-bulk-clear><i class="fa-regular fa-xmark" aria-hidden="true"></i>Clear</button>
        </span>
      </div>`;
  }

  /** Explains the outcome of a batch in one place, with the failures listed. */
  function reportOutcome(title, table, outcome, { onRetry } = {}) {
    const failures = outcome.results.filter((result) => !result.ok);
    const body = `
      <div class="dbd-report">
        <div class="dbd-report-figures">
          <div class="dbd-figure dbd-figure-ok"><strong>${outcome.ok}</strong><span>written</span></div>
          <div class="dbd-figure ${outcome.failed ? 'dbd-figure-bad' : ''}"><strong>${outcome.failed}</strong><span>refused</span></div>
        </div>
        ${failures.length ? `
          <div class="dbd-report-list">
            <h4>What the database refused</h4>
            <ol class="dbd-errors">
              ${failures.slice(0, 25).map((result) => `<li><span class="dbd-line">line ${escapeHTML(result.line)}</span> ${escapeHTML(result.error || 'refused')}</li>`).join('')}
            </ol>
            ${failures.length > 25 ? `<p class="text-faint">…and ${failures.length - 25} more.</p>` : ''}
          </div>` : '<p class="dbd-report-clean"><i class="fa-regular fa-circle-check" aria-hidden="true"></i>Nothing was refused.</p>'}
      </div>`;
    const modal = NC.components.openModal({
      id: 'dbd-report',
      size: 'md',
      eyebrow: `${table.name} · batch write`,
      title,
      content: body,
      footer: `
        ${failures.length ? '<button type="button" class="btn btn-secondary" data-dbd-report-csv><i class="fa-regular fa-download" aria-hidden="true"></i>Download the refused rows</button>' : ''}
        <button type="button" class="btn btn-primary" data-modal-close>Close</button>`
    });
    modal.element.querySelector('[data-dbd-report-csv]')?.addEventListener('click', () => {
      const rows = failures.map((result) => ({
        line: result.line,
        key: JSON.stringify(result.key || {}),
        error: result.error || '',
        sqlstate: result.sqlstate || ''
      }));
      download(`${table.name}-refused-${Date.now()}.csv`, toCsv(['line', 'key', 'sqlstate', 'error'], rows));
    });
    if (onRetry) onRetry();
  }

  async function runBatch(ctx, action, items, title) {
    const close = NC.components.toast(`Writing ${items.length} row${items.length === 1 ? '' : 's'} to ${ctx.table.name}…`, 'info', { duration: 0 });
    try {
      const outcome = await writeRows(ctx.table, action, items);
      if (typeof close === 'function') close();
      ctx.clearSelection();
      await ctx.reload();
      reportOutcome(title, ctx.table, outcome);
      return outcome;
    } catch (error) {
      if (typeof close === 'function') close();
      NC.components.toast(NC.api.userMessage(error, 'The batch could not be written.'), 'error');
      throw error;
    }
  }

  /** Delete, behind a typed confirmation — a count is too easy to click past. */
  function openBulkDelete(ctx) {
    const rows = ctx.selectedRows;
    if (!rows.length) return;
    const items = rows.map((row) => ({ key: keyOf(ctx.table, row), values: {} }));
    const modal = NC.components.openModal({
      id: 'dbd-delete',
      size: 'sm',
      eyebrow: `${ctx.table.name} · ${rows.length} row${rows.length === 1 ? '' : 's'}`,
      title: `Delete ${rows.length} row${rows.length === 1 ? '' : 's'}?`,
      description: 'This removes the rows from the database. There is no undo on this page.',
      content: `
        ${NC.components.notice('Each deletion is recorded in Activity with the values the row held, so a wrong delete can be re-entered by hand. Nothing here restores a row automatically.', 'warning', 'fa-triangle-exclamation')}
        <label class="field-label mt-4" for="dbd-delete-confirm">Type <strong>${escapeHTML(ctx.table.name)}</strong> to confirm</label>
        <input id="dbd-delete-confirm" class="field-input" data-dbd-delete-confirm autocomplete="off" spellcheck="false" placeholder="${escapeHTML(ctx.table.name)}">`,
      footer: `
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-danger" data-dbd-delete-run disabled><i class="fa-regular fa-trash" aria-hidden="true"></i>Delete ${rows.length}</button>`
    });
    const input = modal.element.querySelector('[data-dbd-delete-confirm]');
    const run = modal.element.querySelector('[data-dbd-delete-run]');
    input.addEventListener('input', () => { run.disabled = input.value.trim() !== ctx.table.name; });
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !run.disabled) run.click(); });
    run.addEventListener('click', async () => {
      modal.close();
      await runBatch(ctx, 'delete', items, `${rows.length} row${rows.length === 1 ? '' : 's'} deleted`);
    });
  }

  /** Set one field across the selection — unpublishing thirty comments, say. */
  function openBulkEdit(ctx) {
    const rows = ctx.selectedRows;
    if (!rows.length) return;
    const editable = (ctx.table.columns || []).filter((column) => column.editable !== false && !column.pk);
    const options = editable.map((column) => `<option value="${escapeHTML(column.name)}">${escapeHTML(column.name)} · ${escapeHTML(column.type)}</option>`).join('');
    const modal = NC.components.openModal({
      id: 'dbd-bulk-edit',
      size: 'md',
      eyebrow: `${ctx.table.name} · ${rows.length} row${rows.length === 1 ? '' : 's'}`,
      title: 'Set one field on every selected row',
      description: 'The value is written to each row and recorded in Activity as a change to that row.',
      content: `
        <label class="field-label" for="dbd-bulk-field">Field</label>
        <select id="dbd-bulk-field" class="field-input" data-dbd-bulk-field>${options}</select>
        <label class="field-label mt-4" for="dbd-bulk-value">Value</label>
        <textarea id="dbd-bulk-value" class="field-input field-textarea" rows="3" data-dbd-bulk-value placeholder="The value to write"></textarea>
        <p class="field-hint" data-dbd-bulk-hint>One value, read as the field's type: yes/no for a boolean, JSON for a jsonb, commas for an array.</p>
        <label class="dbd-inline-check"><input type="checkbox" data-dbd-bulk-null> Set the field to NULL instead</label>`,
      footer: `
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-primary" data-dbd-bulk-run><i class="fa-regular fa-pen-to-square" aria-hidden="true"></i>Write to ${rows.length}</button>`
    });
    const fieldSelect = modal.element.querySelector('[data-dbd-bulk-field]');
    const valueInput = modal.element.querySelector('[data-dbd-bulk-value]');
    const nullCheck = modal.element.querySelector('[data-dbd-bulk-null]');
    nullCheck.addEventListener('change', () => {
      valueInput.disabled = nullCheck.checked;
      valueInput.placeholder = nullCheck.checked ? 'NULL' : 'The value to write';
    });
    modal.element.querySelector('[data-dbd-bulk-run]').addEventListener('click', async () => {
      const column = editable.find((item) => item.name === fieldSelect.value);
      if (!column) return;
      let value = null;
      if (!nullCheck.checked) {
        const result = coerce(valueInput.value, { ...column, nullable: true, default: 'explicit' });
        if (!result.ok) { NC.components.toast(result.error, 'error'); valueInput.focus(); return; }
        value = result.value;
        if (value === null && column.nullable === false) {
          NC.components.toast(`${column.name} cannot be empty. Untick NULL or enter a value.`, 'error');
          return;
        }
      }
      const items = rows.map((row) => ({ key: keyOf(ctx.table, row), values: { [column.name]: value } }));
      modal.close();
      await runBatch(ctx, 'update', items, `${column.name} set on ${rows.length} row${rows.length === 1 ? '' : 's'}`);
    });
  }

  /** Copy rows; the primary key is left out so the database assigns a new one. */
  function openDuplicate(ctx) {
    const rows = ctx.selectedRows;
    if (!rows.length) return;
    const payloads = rows.map((row) => duplicatePayload(ctx.table, row));
    const blocked = payloads.filter((payload) => payload.missingRequired.length);
    if (blocked.length) {
      NC.components.toast(`Cannot duplicate: ${blocked[0].missingRequired.join(', ')} has no default, so a copy would have no value. Edit the field on the original first.`, 'error', { duration: 8000 });
      return;
    }
    const missingKey = (ctx.table.columns || []).some((column) => column.pk && !column.default && column.editable !== false);
    if (missingKey) {
      NC.components.toast(`${ctx.table.name} takes its primary key from you, so there is nothing to invent for the copy. Edit the row and change the key instead.`, 'error', { duration: 8000 });
      return;
    }
    runBatch(ctx, 'insert', payloads.map((payload) => ({ values: payload.values })), `${rows.length} row${rows.length === 1 ? '' : 's'} duplicated`);
  }

  function previewTable(plan, table) {
    const rows = [...plan.updates.map((item) => ({ ...item, action: 'update' })), ...plan.inserts.map((item) => ({ ...item, action: 'insert' }))];
    if (!rows.length) return '';
    const names = plan.mappedHeaders.slice(0, 6);
    return `
      <div class="dbd-preview">
        <table class="dbd-preview-table">
          <thead>
            <tr><th>Line</th><th>Action</th>${plan.mappedHeaders.slice(0, 6).map((header) => `<th>${escapeHTML(header)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows.slice(0, PREVIEW_ROWS).map((item) => `
              <tr>
                <td class="dbd-line">${item.line}</td>
                <td><span class="dbc-chip ${item.action === 'update' ? 'dbc-chip-info' : 'dbc-chip-success'}">${item.action}</span></td>
                ${names.map((header) => `<td>${escapeHTML(String(item.values[header] !== undefined ? item.values[header] : ''))}</td>`).join('')}
              </tr>`).join('')}
          </tbody>
        </table>
        ${rows.length > PREVIEW_ROWS ? `<p class="text-faint">Showing the first ${PREVIEW_ROWS} of ${rows.length}.</p>` : ''}
      </div>`;
  }

  /**
   * Import: choose a file, see exactly what it would do, then apply it.
   *
   * The preview is not decoration. It is the only moment the person can see
   * that twenty rows were read as inserts because the key column was blank.
   */
  function openImport(ctx) {
    let plan = null;
    let parsing = null;

    const modal = NC.components.openModal({
      id: 'dbd-import',
      size: 'lg',
      eyebrow: `${ctx.table.name} · import`,
      title: 'Import rows from a CSV',
      description: 'A row whose primary key is filled in updates that row; a row without one is inserted. Nothing is written until you press Import.',
      content: `
        <input type="file" accept=".csv,text/csv" class="field-input" data-dbd-import-file>
        <div class="dbd-import-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-dbd-import-template><i class="fa-regular fa-file-csv" aria-hidden="true"></i>Download a template</button>
          <button type="button" class="btn btn-ghost btn-sm" data-dbd-import-export><i class="fa-regular fa-download" aria-hidden="true"></i>Export these rows first</button>
        </div>
        <div data-dbd-import-preview></div>`,
      footer: `
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-primary" data-dbd-import-run disabled><i class="fa-regular fa-file-import" aria-hidden="true"></i>Import</button>`
    });

    const preview = modal.element.querySelector('[data-dbd-import-preview]');
    const run = modal.element.querySelector('[data-dbd-import-run]');

    modal.element.querySelector('[data-dbd-import-template]').addEventListener('click', () => {
      const columns = (ctx.table.columns || []).filter((column) => column.editable !== false && !column.pk);
      download(`${ctx.table.name}-template.csv`, toCsv(columns, []));
    });
    modal.element.querySelector('[data-dbd-import-export]').addEventListener('click', () => ctx.exportRows());

    modal.element.querySelector('[data-dbd-import-file]').addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      preview.innerHTML = '<p class="dbc-loading"><i class="fa-regular fa-spinner fa-spin" aria-hidden="true"></i>Reading the file…</p>';
      run.disabled = true;
      try {
        parsing = parseCsv(await file.text());
        plan = planImport(ctx.table, parsing);
      } catch (error) {
        preview.innerHTML = `<div class="notice notice-danger">${escapeHTML(error.message || 'The file could not be read.')}</div>`;
        return;
      }

      const unknown = plan.ignoredHeaders.length
        ? `<div class="notice notice-muted mt-3"><strong>Ignored:</strong> ${escapeHTML(plan.ignoredHeaders.join(', '))} — no column by that name on ${escapeHTML(ctx.table.name)}.</div>`
        : '';
      preview.innerHTML = `
        <div class="dbd-import-summary">
          <span class="dbc-chip dbc-chip-success">${plan.summary.inserts} to insert</span>
          <span class="dbc-chip dbc-chip-info">${plan.summary.updates} to update</span>
          <span class="dbc-chip ${plan.summary.errors ? 'dbc-chip-danger' : 'dbc-chip-neutral'}">${plan.summary.errors} refused</span>
          <span class="dbc-chip dbc-chip-neutral">${plan.summary.total} line${plan.summary.total === 1 ? '' : 's'} read</span>
        </div>
        ${unknown}
        ${plan.errors.length ? `
          <div class="dbd-report-list mt-4">
            <h4>Lines that cannot be imported</h4>
            <ol class="dbd-errors">
              ${plan.errors.slice(0, 12).map((error) => `<li><span class="dbd-line">line ${error.line}</span> ${escapeHTML(error.message)}</li>`).join('')}
            </ol>
            ${plan.errors.length > 12 ? `<p class="text-faint">…and ${plan.errors.length - 12} more.</p>` : ''}
            <button type="button" class="btn btn-ghost btn-sm" data-dbd-import-errors><i class="fa-regular fa-download" aria-hidden="true"></i>Download the refused lines</button>
          </div>` : ''}
        ${previewTable(plan, ctx.table)}`;

      preview.querySelector('[data-dbd-import-errors]')?.addEventListener('click', () => {
        download(`${ctx.table.name}-refused-lines-${Date.now()}.csv`,
          toCsv(['line', 'error'], plan.errors.map((error) => ({ line: error.line, error: error.message }))));
      });

      run.disabled = !(plan.inserts.length || plan.updates.length);
    });

    run.addEventListener('click', async () => {
      if (!plan) return;
      modal.close();
      const close = NC.components.toast('Importing…', 'info', { duration: 0 });
      try {
        let ok = 0;
        let failed = 0;
        const results = [];
        if (plan.updates.length) {
          const outcome = await writeRows(ctx.table, 'update', plan.updates.map((item) => ({ key: item.key, values: item.values, line: item.line })));
          ok += outcome.ok; failed += outcome.failed; results.push(...outcome.results);
        }
        if (plan.inserts.length) {
          const outcome = await writeRows(ctx.table, 'insert', plan.inserts.map((item) => ({ values: item.values, line: item.line })));
          ok += outcome.ok; failed += outcome.failed; results.push(...outcome.results);
        }
        if (typeof close === 'function') close();
        ctx.clearSelection();
        await ctx.reload();
        reportOutcome('Import finished', ctx.table, { ok, failed, results });
      } catch (error) {
        if (typeof close === 'function') close();
        NC.components.toast(NC.api.userMessage(error, 'The import could not be completed.'), 'error');
      }
    });
  }

  function bindBulk(content, ctx) {
    content.querySelector('[data-dbd-bulk-clear]')?.addEventListener('click', () => {
      ctx.clearSelection();
      ctx.rerender();
    });
    content.querySelector('[data-dbd-bulk-export]')?.addEventListener('click', () => {
      download(`${ctx.table.name}-selected-${Date.now()}.csv`, toCsv(ctx.table.columns, ctx.selectedRows));
    });
    content.querySelector('[data-dbd-bulk-delete]')?.addEventListener('click', () => openBulkDelete(ctx));
    content.querySelector('[data-dbd-bulk-edit]')?.addEventListener('click', () => openBulkEdit(ctx));
    content.querySelector('[data-dbd-bulk-duplicate]')?.addEventListener('click', () => openDuplicate(ctx));
  }

  NC.dbData = Object.freeze({
    MAX_BATCH,
    typeOf,
    parseCsv,
    coerce,
    keyColumns,
    keyOf,
    selectionKey,
    hasKey,
    insertableColumns,
    planImport,
    duplicatePayload,
    toCsv,
    chunk,
    writeRows,
    bulkBarHtml,
    bindBulk,
    openBulkDelete,
    openBulkEdit,
    openDuplicate,
    openImport,
    reportOutcome,
    download
  });
})(window.NC);
