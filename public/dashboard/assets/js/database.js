(function (NC) {
  'use strict';

  /**
   * Database — the whole architecture on one page.
   *
   * Three views of the same schema registry (schema-registry.js):
   *   Data     every row of every table, every field editable
   *   Schema   every field, its type, default, keys and relationships
   *   Diagram  the entity-relationship map, drawn from the foreign keys
   *
   * This is a raw editor: it writes straight to Supabase, bypassing the
   * careful forms on the Blogs / Forum / Reports pages. That is the point —
   * it is for architecture, repairs and one-off fixes — and the page says so
   * at the top. Views are read-only, audit tables are flagged, and credential
   * columns are masked and locked.
   */

  const { escapeHTML, formatDateTime, debounce, qs, qsa, truncate, copyText } = NC.utils;
  const schema = NC.schema;
  const restBase = `${NC_CONFIG.supabase.url.replace(/\/$/, '')}${NC_CONFIG.supabase.restPath}`;

  const SENSITIVE_COLUMNS = new Set(['password_hash', 'token_hash']);
  const LONG_TEXT_COLUMNS = new Set([
    'content', 'body', 'description', 'csv', 'snapshot', 'note', 'reason',
    'explanation', 'outcome_reason', 'decision_reason', 'lyrics', 'about',
    'seo_description', 'default_seo_description', 'site_description', 'excerpt',
    'previous_value', 'new_value'
  ]);
  const LABEL_COLUMNS = ['title', 'name', 'label', 'slug', 'code', 'email', 'username', 'display_name'];
  const ROW_CAP = 1000;   // rows the fallback path loads in one go
  const PAGE_SIZE = 50;   // rows per page; the console RPC caps a page at 200

  let root = null;
  let activeTable = null;
  let activeTab = 'data';
  let rows = [];
  let totalRows = 0;
  let truncated = false;
  let page = 1;
  let query = '';
  let counts = {};
  let countsLoaded = false;
  let fkOptions = {};
  let loadError = null;
  let navigationId = 0;
  let searchTimer = null;
  let selected = new Set();   // NC.dbData.selectionKey() of every ticked row
  let filters = {};           // exact matches, e.g. { author_id: '6f2c…' }
  let filterLabel = '';       // "author_id = 6f2c…", for the chip that clears it
  let readOnlyTable = false;  // the auth/audit tables; readable, never writable
  let serverPaging = true;    // false once the console RPC is known to be absent

  // ---------------------------------------------------------------- helpers

  function isView(table) {
    return table.kind === 'view';
  }

  function isEditable(table) {
    return !isView(table);
  }

  function columnEditable(table, column) {
    if (!isEditable(table)) return false;
    if (SENSITIVE_COLUMNS.has(column.name)) return false;
    return column.editable !== false;
  }

  function pkColumns(table) {
    if (table.pk && table.pk.length) return table.pk;
    return table.columns.filter((column) => column.pk).map((column) => column.name);
  }

  function pkValues(table, row) {
    const values = {};
    for (const name of pkColumns(table)) values[name] = row[name];
    return values;
  }

  function pkLabel(table, row) {
    const values = pkValues(table, row);
    const parts = Object.entries(values).map(([key, value]) => `${key} = ${value}`);
    return parts.length ? parts.join(', ') : 'this row';
  }

  function rowTitle(table, row) {
    for (const name of LABEL_COLUMNS) {
      if (row[name]) return String(row[name]);
    }
    return pkLabel(table, row);
  }

  function typeFamily(column) {
    const type = (column.type || 'text').toLowerCase();
    if (type.includes('bool')) return 'boolean';
    if (type.includes('int') || type.includes('numeric') || type.includes('decimal') || type.includes('real') || type.includes('double')) return 'number';
    if (type.includes('json')) return 'json';
    if (type.endsWith('[]') || type.includes('array')) return 'array';
    if (type.includes('timestamptz') || type.includes('timestamp')) return 'datetime';
    if (type === 'date') return 'date';
    if (type.includes('uuid')) return 'uuid';
    return 'text';
  }

  function isLongText(column) {
    return LONG_TEXT_COLUMNS.has(column.name) || column.name.endsWith('_description');
  }

  function displayValue(column, value) {
    if (value === null || value === undefined || value === '') return '—';
    if (SENSITIVE_COLUMNS.has(column.name)) return '••••••••';
    const family = typeFamily(column);
    if (family === 'boolean') return value ? 'Yes' : 'No';
    if (family === 'array') return Array.isArray(value) ? value.join(', ') || '—' : String(value);
    if (family === 'json') {
      try { return JSON.stringify(value); } catch (_) { return String(value); }
    }
    if (family === 'datetime' || family === 'date') return formatDateTime(value);
    return String(value);
  }

  function shortValue(column, value) {
    const text = displayValue(column, value);
    return text.length > 90 ? `${text.slice(0, 90)}…` : text;
  }

  function fullValue(column, value) {
    if (value === null || value === undefined) return '';
    if (SENSITIVE_COLUMNS.has(column.name)) return '••••••••';
    const family = typeFamily(column);
    if (family === 'json') {
      try { return JSON.stringify(value, null, 2); } catch (_) { return String(value); }
    }
    if (Array.isArray(value)) return value.join(', ');
    return String(value);
  }

  /** Rows on screen: the server's page, or a slice of the fallback load. */
  function pageRows() {
    if (serverPaging) return rows;
    const visible = filteredRows();
    const start = (page - 1) * PAGE_SIZE;
    return visible.slice(start, start + PAGE_SIZE);
  }

  function pageTotal() {
    return serverPaging ? totalRows : filteredRows().length;
  }

  /** The ticked rows, in the order they appear on the page. */
  function selectedRows() {
    if (!NC.dbData) return [];
    return rows.filter((row) => selected.has(NC.dbData.selectionKey(activeTable, row)));
  }

  /** What the bulk dialogs and the importer need from this page. */
  function dataContext() {
    return {
      table: activeTable,
      selectedRows: selectedRows(),
      clearSelection: () => selected.clear(),
      rerender: renderContent,
      reload: loadRows,
      exportRows: exportCsv
    };
  }

  function filteredRows() {
    if (!query) return rows;
    const needle = query.toLocaleLowerCase();
    return rows.filter((row) => activeTable.columns.some((column) => {
      const value = row[column.name];
      if (value === null || value === undefined) return false;
      return fullValue(column, value).toLocaleLowerCase().includes(needle);
    }));
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (activeTable) params.set('table', activeTable.name);
    if (activeTab !== 'data') params.set('tab', activeTab);
    const queryString = params.toString();
    window.history.replaceState(null, '', `#/database${queryString ? `?${queryString}` : ''}`);
  }

  // ------------------------------------------------------------------ writes

  function pkParams(table, row) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(pkValues(table, row))) {
      params.set(key, `eq.${value}`);
    }
    return params;
  }

  /**
   * Every write on this page goes through `dashboard_row_write`
   * (supabase/2026-12-16_dashboard_database_console.sql):
   *
   *   - it validates the table, the columns, the key and the generated columns
   *     server-side, so a typo comes back as a sentence instead of a silent
   *     no-op or a half-written row;
   *   - it copies the values before and after into public.dashboard_data_audit,
   *     which is what the Activity tab reads — a raw PATCH leaves no trace of
   *     what the field used to say;
   *   - it refuses the auth tables outright, because a grid is not the place to
   *     delete the role you are signed in with (Users & Roles is).
   *
   * On a database that has not run the migration yet the function is missing;
   * the write then falls back to the plain REST call and says so, rather than
   * failing a repair on a page that used to work.
   */
  async function writeThroughConsole(action, table, key, values) {
    try {
      const result = await NC.api.rpc('dashboard_row_write', {
        p_table: table.name,
        p_action: action,
        p_key: key || {},
        p_values: values || {}
      });
      return { data: result, audited: true };
    } catch (error) {
      if (!error || (!error.isRpcMissing && error.code !== 'PGRST202')) throw error;
      NC.components.toast('Saved without an audit record: the database console functions are not installed yet. Run supabase/2026-12-16_dashboard_database_console.sql.', 'warning', { duration: 10000 });
      return { data: null, audited: false, fallback: true, error };
    }
  }

  async function patchRow(table, row, payload) {
    const key = pkValues(table, row);
    const console_ = await writeThroughConsole('update', table, key, payload);
    if (!console_.fallback) return console_.data && console_.data.after ? console_.data.after : console_.data;
    const { data } = await NC.api.request(`${restBase}/${table.name}?${pkParams(table, row)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(payload)
    });
    return Array.isArray(data) ? data[0] : data;
  }

  async function deleteRowByPk(table, row) {
    const console_ = await writeThroughConsole('delete', table, pkValues(table, row), {});
    if (!console_.fallback) return;
    await NC.api.request(`${restBase}/${table.name}?${pkParams(table, row)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' }
    });
  }

  async function saveRow(table, existing, payload) {
    if (existing) return patchRow(table, existing, payload);
    const console_ = await writeThroughConsole('insert', table, {}, payload);
    if (!console_.fallback) return console_.data && console_.data.after ? console_.data.after : console_.data;
    return NC.api.insert(table.name, payload);
  }

  async function removeRow(table, row) {
    const referencedBy = table.referencedBy || [];
    const accepted = await NC.components.confirm({
      title: `Delete from ${table.name}?`,
      description: `“${truncate(rowTitle(table, row), 80)}” will be permanently removed. This action cannot be undone.`,
      details: referencedBy.length
        ? `Other tables point at this one (${referencedBy.map((rel) => rel.from).join(', ')}). Rows that reference it will be removed too, or the delete will be refused.`
        : '',
      confirmLabel: 'Delete row'
    });
    if (!accepted) return false;
    await deleteRowByPk(table, row);
    NC.components.toast('Row deleted.', 'success');
    return true;
  }

  // ------------------------------------------------------------- FK pickers

  function labelColumnFor(table) {
    return LABEL_COLUMNS.find((name) => table.columns.some((column) => column.name === name)) || null;
  }

  async function loadFkOptions(tableName) {
    if (fkOptions[tableName]) return fkOptions[tableName];
    const target = schema.byName[tableName];
    if (!target) return [];
    const labelColumn = labelColumnFor(target);
    const select = labelColumn && labelColumn !== 'id' ? `id,${labelColumn}` : 'id';
    try {
      const { data } = await NC.api.list(tableName, { select, limit: 300 });
      fkOptions[tableName] = data.map((row) => ({
        value: row.id,
        label: labelColumn ? `${row[labelColumn] || row.id} · ${String(row.id).slice(0, 8)}…` : String(row.id).slice(0, 8)
      }));
    } catch (_) {
      fkOptions[tableName] = [];
    }
    return fkOptions[tableName];
  }

  // ------------------------------------------------------------------- data

  function isMissingConsole(error) {
    return Boolean(error) && (error.code === 'PGRST202' || error.status === 404);
  }

  /**
   * Rows come from `dashboard_table_rows`, not from a direct REST select.
   *
   * That one change is what makes the page complete: fourteen of the
   * forty-one tables have RLS switched on and no policy at all — the
   * moderation trail, the reader activity log, the dashboard's own auth tables —
   * so a direct select returns either nothing or a permission error, and the
   * page showed an empty grid for a table that holds the evidence. The RPC is
   * the same data reached through the permission gate that already guards this
   * page, and it pages, searches and filters on the server, so the grid is no
   * longer capped at the first thousand rows of a table.
   *
   * A database that has not run the console migrations gets the old behaviour:
   * a direct select of the first ROW_CAP rows, filtered in the browser.
   */
  async function loadRows() {
    if (!activeTable) return;
    loadError = null;
    selected.clear();

    const orderName = activeTable.columns.some((column) => column.name === 'created_at')
      ? 'created_at'
      : (pkColumns(activeTable)[0] || '');
    const direction = orderName === 'created_at' ? 'desc' : 'asc';

    try {
      const payload = await NC.api.rpc('dashboard_table_rows', {
        p_table: activeTable.name,
        p_limit: PAGE_SIZE,
        p_offset: (page - 1) * PAGE_SIZE,
        p_search: query,
        p_order: orderName,
        p_dir: direction,
        p_filters: filters
      });
      rows = payload && Array.isArray(payload.rows) ? payload.rows : [];
      totalRows = Number(payload && payload.total) || 0;
      readOnlyTable = Boolean(payload && payload.read_only);
      truncated = false;
      serverPaging = true;
      counts[activeTable.name] = totalRows;
    } catch (error) {
      if (!isMissingConsole(error)) {
        rows = [];
        totalRows = 0;
        truncated = false;
        readOnlyTable = false;
        loadError = error;
        counts[activeTable.name] = null;
      } else {
        await loadRowsThroughRest();
      }
    }
    renderContent();
    renderSidebarCounts();
  }

  /** The pre-console path: one REST select, filtered in the browser. */
  async function loadRowsThroughRest() {
    serverPaging = false;
    readOnlyTable = false;
    const orderColumn = activeTable.columns.some((column) => column.name === 'created_at')
      ? 'created_at.desc'
      : (pkColumns(activeTable)[0] ? `${pkColumns(activeTable)[0]}.asc` : undefined);
    try {
      const { data, count } = await NC.api.list(activeTable.name, {
        select: '*',
        order: orderColumn,
        limit: ROW_CAP,
        count: true
      });
      rows = data;
      totalRows = count;
      truncated = count > data.length;
      counts[activeTable.name] = count;
    } catch (error) {
      rows = [];
      totalRows = 0;
      truncated = false;
      loadError = error;
      counts[activeTable.name] = null;
    }
  }

  /**
   * The count beside each table in the sidebar, through the same door the grid
   * uses — `NC.api.count()` is a REST HEAD, which answers 0 or an error for the
   * fourteen tables whose RLS has no policy. Four at a time: forty-one round
   * trips in parallel is how a page feels broken on a phone.
   */
  async function loadCounts() {
    const queue = schema.tables.slice();
    const worker = async () => {
      while (queue.length) {
        const table = queue.shift();
        try {
          const payload = await NC.api.rpc('dashboard_table_rows', {
            p_table: table.name, p_limit: 1, p_offset: 0
          });
          counts[table.name] = Number(payload && payload.total) || 0;
        } catch (error) {
          if (!isMissingConsole(error)) { counts[table.name] = null; continue; }
          try { counts[table.name] = await NC.api.count(table.name); } catch (_) { counts[table.name] = null; }
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    countsLoaded = true;
    renderSidebarCounts();
    renderStats();
  }

  // --------------------------------------------------------------- rendering

  function renderStats() {
    const node = qs('[data-db-stats]', root);
    if (!node) return;
    const known = Object.values(counts).filter((value) => typeof value === 'number');
    const total = known.reduce((sum, value) => sum + value, 0);
    const unreadable = schema.tables.filter((table) => counts[table.name] === null).length;
    node.innerHTML = `
      <span><i class="fa-regular fa-table" aria-hidden="true"></i><strong>${schema.tableCount}</strong> tables &amp; views</span>
      <span><i class="fa-regular fa-columns-3" aria-hidden="true"></i><strong>${schema.fieldCount}</strong> fields</span>
      <span><i class="fa-regular fa-diagram-project" aria-hidden="true"></i><strong>${schema.relationships.length}</strong> relationships</span>
      <span><i class="fa-regular fa-database" aria-hidden="true"></i><strong>${countsLoaded ? total.toLocaleString() : '…'}</strong> rows</span>
      ${unreadable ? `<span class="db-stat-warn"><i class="fa-regular fa-lock" aria-hidden="true"></i><strong>${unreadable}</strong> not readable by your role</span>` : ''}`;
  }

  function renderSidebarCounts() {
    qsa('[data-db-count]', root).forEach((node) => {
      const value = counts[node.dataset.dbCount];
      node.textContent = value === null || value === undefined ? '—' : value.toLocaleString();
      node.classList.toggle('is-locked', value === null);
    });
  }

  function sidebarHtml() {
    const groups = schema.groups.map((group) => {
      const tables = schema.tables.filter((table) => table.group === group);
      return `
        <div class="db-group">
          <p class="db-group-title">${escapeHTML(group)}</p>
          ${tables.map((table) => `
            <button type="button" class="db-table-item ${activeTable && activeTable.name === table.name ? 'is-active' : ''}" data-db-table="${escapeHTML(table.name)}" aria-current="${activeTable && activeTable.name === table.name ? 'true' : 'false'}">
              <i class="fa-regular ${escapeHTML(table.icon)}" aria-hidden="true"></i>
              <span class="db-table-meta">
                <strong>${escapeHTML(table.label)}</strong>
                <small>${escapeHTML(table.name)}${isView(table) ? ' · view' : ''}</small>
              </span>
              <span class="db-count" data-db-count="${escapeHTML(table.name)}">…</span>
            </button>`).join('')}
        </div>`;
    }).join('');
    return `
      <aside class="db-sidebar surface">
        <label class="search-field db-search">
          <i class="fa-regular fa-magnifying-glass" aria-hidden="true"></i>
          <span class="sr-only">Search tables</span>
          <input type="search" placeholder="Search tables…" data-db-table-search>
        </label>
        <div class="db-table-list" data-db-table-list>${groups}</div>
      </aside>`;
  }

  function tableHeaderHtml() {
    const table = activeTable;
    if (!table) return '';
    const badges = [
      isView(table) ? '<span class="status-badge status-neutral">View — read only</span>' : '<span class="status-badge status-success">Table</span>',
      table.audit ? '<span class="status-badge status-warning">Audit trail</span>' : '',
      table.migration ? `<span class="status-badge status-neutral">${escapeHTML(table.migration)}</span>` : ''
    ].filter(Boolean).join('');
    return `
      <div class="db-table-head">
        <div class="min-w-0">
          <div class="db-table-title">
            <i class="fa-regular ${escapeHTML(table.icon)}" aria-hidden="true"></i>
            <h2>${escapeHTML(table.label)}</h2>
            <code>${escapeHTML(table.name)}</code>
            ${badges}
          </div>
          <p class="text-muted-foreground">${escapeHTML(table.description)}</p>
        </div>
        <div class="db-tabs" role="tablist" aria-label="Database views">
          ${[['data', 'fa-table', 'Data'], ['schema', 'fa-columns-3', 'Schema'], ['diagram', 'fa-diagram-project', 'Diagram']]
            .concat((NC.dbAccess?.tabs || []).map((tab) => [tab.id, tab.icon, tab.label]))
            .concat((NC.dbConsole?.tabs || []).map((tab) => [tab.id, tab.icon, tab.label]))
            .map(([id, icon, label]) => `
              <button type="button" role="tab" aria-selected="${activeTab === id}" class="db-tab ${activeTab === id ? 'is-active' : ''}" data-db-tab="${id}">
                <i class="fa-regular ${icon}" aria-hidden="true"></i>${label}
              </button>`).join('')}
        </div>
      </div>`;
  }

  function renderContent() {
    const content = qs('[data-db-content]', root);
    if (!content) return;
    if (!activeTable) {
      content.innerHTML = NC.components.emptyState({
        icon: 'fa-database',
        title: 'Choose a table',
        description: 'Every table and view in the database is listed on the left. Pick one to see its fields, its rows and where it connects.'
      });
      return;
    }
    content.innerHTML = tableHeaderHtml() + (
      activeTab === 'data' ? dataTabHtml()
      : activeTab === 'schema' ? schemaTabHtml()
      : activeTab === 'diagram' ? diagramTabHtml()
        : (NC.dbAccess?.render(activeTab, activeTable)
          || NC.dbConsole?.render(activeTab, activeTable)
          || '')
    );
    bindContent(content);
  }

  // ------------------------------------------------------------- data tab

  function dataTabHtml() {
    if (loadError) {
      const denied = loadError.status === 401 || loadError.status === 403 || loadError.code === '42501';
      return `
        <section class="surface db-panel">
          ${NC.components.emptyState({
            icon: denied ? 'fa-lock' : 'fa-triangle-exclamation',
            title: denied ? 'Your role cannot read this table' : 'This table could not be loaded',
            description: denied
              ? `The database refused the read. The Schema tab still shows every field, and the Diagram shows where this table connects. Ask a Super Admin to grant your role access if you need the rows.`
              : NC.api.userMessage(loadError, 'The rows could not be loaded.'),
            action: '<button type="button" class="btn btn-secondary" data-db-retry><i class="fa-regular fa-rotate" aria-hidden="true"></i>Try again</button>'
          })}
        </section>`;
    }

    const keyed = pkColumns(activeTable).length > 0;
    const writable = isEditable(activeTable) && !readOnlyTable && keyed;
    const visible = pageRows();
    const total = pageTotal();
    const selection = selectedRows();
    const allSelected = visible.length > 0 && selection.length === visible.length;
    const selectedKeys = new Set(selection.map((row) => NC.dbData.selectionKey(activeTable, row)));
    const hasFilter = Object.keys(filters).length > 0;

    const head = activeTable.columns.map((column) => `
      <th>
        <span class="db-col-head">
          <span class="db-col-name">${escapeHTML(column.name)}</span>
          <span class="db-col-type">${escapeHTML(column.type)}</span>
          ${column.pk ? '<i class="fa-solid fa-key" aria-hidden="true" title="Primary key"></i>' : ''}
          ${column.fk ? '<i class="fa-solid fa-link" aria-hidden="true" title="Foreign key"></i>' : ''}
          ${SENSITIVE_COLUMNS.has(column.name) ? '<i class="fa-solid fa-lock" aria-hidden="true" title="Credential — masked"></i>' : ''}
        </span>
      </th>`).join('');

    const body = visible.map((row, index) => {
      // `rows.indexOf` rather than `index`: the fallback path keeps every loaded
      // row in `rows` and shows a slice of it, and the row buttons index into
      // `rows`.
      const rowIndex = rows.indexOf(row);
      const checked = selectedKeys.has(NC.dbData.selectionKey(activeTable, row));
      const cells = activeTable.columns.map((column) => {
        const value = row[column.name];
        const canEdit = writable && columnEditable(activeTable, column);
        const family = typeFamily(column);
        const isBool = family === 'boolean';
        const isComplex = family === 'json' || family === 'array' || isLongText(column);
        const related = column.fk && schema.byName[column.fk.table]
          && value !== null && value !== undefined && String(value) !== '';
        return `
          <td data-label="${escapeHTML(column.name)}"
              class="db-cell ${canEdit ? 'is-editable' : ''} ${isBool ? 'is-bool' : ''}"
              ${canEdit ? `data-db-cell="${escapeHTML(column.name)}" data-db-row="${rowIndex}" tabindex="0" role="button" aria-label="Edit ${escapeHTML(column.name)}"` : ''}>
            ${isBool
              ? `<span class="db-bool ${value ? 'is-on' : 'is-off'}"><i class="fa-regular ${value ? 'fa-circle-check' : 'fa-circle'}"></i>${value ? 'Yes' : 'No'}</span>`
              : `<span class="db-cell-value" title="${escapeHTML(fullValue(column, value))}">${escapeHTML(shortValue(column, value))}</span>`}
            ${related ? `<button type="button" class="dbd-fk" data-db-fk-table="${escapeHTML(column.fk.table)}" data-db-fk-column="${escapeHTML(column.fk.column)}" data-db-fk-value="${escapeHTML(String(value))}" title="Show the ${escapeHTML(column.fk.table)} row this points at" aria-label="Show the related ${escapeHTML(column.fk.table)} row"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></button>` : ''}
            ${canEdit && isComplex ? '<i class="fa-regular fa-pen db-cell-pen" aria-hidden="true"></i>' : ''}
          </td>`;
      }).join('');
      return `
        <tr class="${checked ? 'is-selected' : ''}">
          <td class="db-select-cell">
            <input type="checkbox" data-db-select="${index}" ${checked ? 'checked' : ''} ${keyed ? '' : 'disabled'} aria-label="Select this row">
          </td>
          <td class="db-row-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-db-edit-row="${rowIndex}" aria-label="Edit this row"><i class="fa-regular fa-pen" aria-hidden="true"></i></button>
            ${writable ? `<button type="button" class="btn btn-ghost btn-ghost-danger btn-sm" data-db-delete-row="${rowIndex}" aria-label="Delete this row"><i class="fa-regular fa-trash" aria-hidden="true"></i></button>` : ''}
          </td>
          ${cells}
        </tr>`;
    }).join('');

    const lockNotice = readOnlyTable
      ? NC.components.notice(`${activeTable.name} is one of the dashboard's own auth or audit tables. Its rows are readable here so you can see what the dashboard is doing; they are changed in Users & Roles, and this page refuses to write to it.`, 'muted', 'fa-lock')
      : '';
    const filterChip = hasFilter
      ? `<div class="dbd-filters">
          <button type="button" class="dbd-filter-chip" data-dbd-clear-filter>
            <i class="fa-solid fa-filter" aria-hidden="true"></i>${escapeHTML(filterLabel || 'filtered')}<i class="fa-regular fa-xmark" aria-hidden="true"></i>
          </button>
          <span class="text-faint">Showing the rows that match. Clear the filter to see everything again.</span>
        </div>`
      : '';

    return `
      <section class="surface db-panel">
        <div class="list-toolbar db-toolbar">
          <label class="search-field">
            <i class="fa-regular fa-magnifying-glass" aria-hidden="true"></i>
            <span class="sr-only">Search rows</span>
            <input type="search" placeholder="Search every text field…" value="${escapeHTML(query)}" data-db-search>
          </label>
          <span class="text-muted-foreground toolbar-note">
            ${total.toLocaleString()} row${total === 1 ? '' : 's'}${query ? ` matching “${escapeHTML(query)}”` : ''}
            ${serverPaging ? '' : `· first ${ROW_CAP.toLocaleString()} loaded`}
            ${writable ? '· click a cell to edit it' : '· read only'}
          </span>
          <span class="db-toolbar-actions">
            ${writable ? '<button type="button" class="btn btn-secondary btn-sm" data-db-import><i class="fa-regular fa-file-import" aria-hidden="true"></i>Import</button>' : ''}
            <button type="button" class="btn btn-secondary btn-sm" data-db-export><i class="fa-regular fa-download" aria-hidden="true"></i>CSV</button>
            <button type="button" class="btn btn-secondary btn-sm" data-db-refresh><i class="fa-regular fa-rotate" aria-hidden="true"></i>Refresh</button>
            ${writable ? '<button type="button" class="btn btn-primary btn-sm" data-db-add><i class="fa-regular fa-plus" aria-hidden="true"></i>Add row</button>' : ''}
          </span>
        </div>
        ${lockNotice}
        ${filterChip}
        ${NC.dbData ? NC.dbData.bulkBarHtml({ count: selection.length, editable: writable }) : ''}
        ${visible.length ? `
          <div class="db-grid-wrap">
            <table class="db-grid">
              <thead><tr>
                <th class="db-select-head"><input type="checkbox" data-db-select-all ${allSelected ? 'checked' : ''} ${keyed ? '' : 'disabled'} aria-label="Select every row on this page"></th>
                <th class="db-row-actions-head"><span class="sr-only">Row</span></th>
                ${head}
              </tr></thead>
              <tbody>${body}</tbody>
            </table>
          </div>
          ${total > PAGE_SIZE ? NC.components.pagination({ page, pageSize: PAGE_SIZE, total }) : ''}`
        : NC.components.emptyState({
            icon: query || hasFilter ? 'fa-magnifying-glass' : 'fa-inbox',
            title: query || hasFilter ? 'No rows match' : 'No rows yet',
            description: query || hasFilter
              ? 'Nothing matched. Clear the search or the filter and try again.'
              : 'This table is empty. Add the first row, import a CSV, or check whether the app writes here.',
            action: writable && !query && !hasFilter ? '<button type="button" class="btn btn-primary" data-db-add><i class="fa-regular fa-plus" aria-hidden="true"></i>Add row</button>' : ''
          })}
      </section>`;
  }

  // ----------------------------------------------------------- schema tab

  function schemaTabHtml() {
    const table = activeTable;
    const fields = table.columns.map((column, index) => `
      <tr>
        <td class="text-faint">${index + 1}</td>
        <td><code class="db-code">${escapeHTML(column.name)}</code>
          ${column.pk ? ' <span class="status-badge status-neutral">PK</span>' : ''}
          ${column.unique ? ' <span class="status-badge status-neutral">unique</span>' : ''}
          ${SENSITIVE_COLUMNS.has(column.name) ? ' <span class="status-badge status-warning">credential</span>' : ''}
        </td>
        <td><code class="db-code db-type">${escapeHTML(column.type)}</code></td>
        <td>${column.nullable ? 'Yes' : 'No'}</td>
        <td><code class="db-code">${escapeHTML(column.default || '—')}</code></td>
        <td>${column.fk
          ? (schema.byName[column.fk.table]
              ? `<button type="button" class="db-link" data-db-goto="${escapeHTML(column.fk.table)}">${escapeHTML(column.fk.table)}.${escapeHTML(column.fk.column)}</button>`
              : `<code class="db-code">${escapeHTML(column.fk.table)}.${escapeHTML(column.fk.column)}</code> <small class="text-faint">(Supabase auth)</small>`)
            + (column.fk.onDelete ? ` <small class="text-faint">on delete ${escapeHTML(column.fk.onDelete)}</small>` : '')
          : '—'}</td>
        <td class="text-muted-foreground">${escapeHTML(column.note || column.check || '')}</td>
      </tr>`).join('');

    const relList = (items, empty) => items.length ? `
      <ul class="db-rel-list">
        ${items.map((rel) => `
          <li>
            <code class="db-code">${escapeHTML(rel.from)}.${escapeHTML(rel.column)}</code>
            <i class="fa-regular fa-arrow-right" aria-hidden="true"></i>
            <button type="button" class="db-link" data-db-goto="${escapeHTML(rel.to)}"><code class="db-code">${escapeHTML(rel.to)}.${escapeHTML(rel.toColumn)}</code></button>
            ${rel.onDelete ? `<small class="text-faint">on delete ${escapeHTML(rel.onDelete)}</small>` : ''}
          </li>`).join('')}
      </ul>` : `<p class="text-muted-foreground">${empty}</p>`;

    return `
      <section class="surface db-panel">
        <div class="db-schema-meta">
          <div><span>Kind</span><strong>${isView(table) ? 'View (read only)' : 'Table'}</strong></div>
          <div><span>Fields</span><strong>${table.columns.length}</strong></div>
          <div><span>Primary key</span><strong>${pkColumns(table).join(', ') || '—'}</strong></div>
          <div><span>Rows</span><strong>${counts[table.name] === null || counts[table.name] === undefined ? '—' : counts[table.name].toLocaleString()}</strong></div>
          ${table.migration ? `<div><span>Created by</span><strong>${escapeHTML(table.migration)}</strong></div>` : ''}
        </div>
        <div class="db-grid-wrap">
          <table class="db-grid db-schema-grid">
            <thead><tr><th>#</th><th>Field</th><th>Type</th><th>Nullable</th><th>Default</th><th>References</th><th>Notes</th></tr></thead>
            <tbody>${fields}</tbody>
          </table>
        </div>
      </section>
      <section class="surface db-panel">
        <h3 class="db-panel-title"><i class="fa-regular fa-arrow-right" aria-hidden="true"></i>This table references</h3>
        ${relList(table.relationships || [], 'No foreign keys — this table stands alone.')}
        <h3 class="db-panel-title mt-5"><i class="fa-regular fa-arrow-left" aria-hidden="true"></i>Referenced by</h3>
        ${relList(table.referencedBy || [], 'Nothing points at this table.')}
      </section>`;
  }

  // ---------------------------------------------------------- diagram tab

  const DIAGRAM = { boxW: 252, gapX: 84, gapY: 52, maxCols: 8, rowH: 19, headH: 34 };

  function boxHeight(table) {
    const shown = Math.min(table.columns.length, DIAGRAM.maxCols);
    const more = table.columns.length > DIAGRAM.maxCols ? 1 : 0;
    return DIAGRAM.headH + shown * DIAGRAM.rowH + more * DIAGRAM.rowH + 10;
  }

  function layoutDiagram() {
    const ordered = [...schema.tables].sort((a, b) => {
      const group = a.group.localeCompare(b.group);
      if (group) return group;
      return a.relationships.length - b.relationships.length;
    });
    const columns = 4;
    const heights = new Array(columns).fill(0);
    const positions = {};
    for (const table of ordered) {
      const height = boxHeight(table);
      let column = 0;
      for (let i = 1; i < columns; i += 1) {
        if (heights[i] < heights[column]) column = i;
      }
      const x = column * (DIAGRAM.boxW + DIAGRAM.gapX);
      const y = heights[column];
      positions[table.name] = { x, y, w: DIAGRAM.boxW, h: height };
      heights[column] += height + DIAGRAM.gapY;
    }
    return { positions, width: columns * DIAGRAM.boxW + (columns - 1) * DIAGRAM.gapX, height: Math.max(...heights) };
  }

  function diagramTabHtml() {
    const { positions, width, height } = layoutDiagram();
    const boxes = schema.tables.map((table) => {
      const pos = positions[table.name];
      const shown = table.columns.slice(0, DIAGRAM.maxCols);
      const rowsHtml = shown.map((column) => `
        <text x="12" y="${DIAGRAM.headH + 14 + shown.indexOf(column) * DIAGRAM.rowH}" class="db-erd-col">
          <tspan class="db-erd-col-name">${escapeHTML(column.name)}</tspan>
          <tspan class="db-erd-col-type" dx="6">${escapeHTML(column.type)}</tspan>
          ${column.pk ? '<tspan class="db-erd-key" dx="6">PK</tspan>' : ''}
          ${column.fk ? '<tspan class="db-erd-fk" dx="6">FK</tspan>' : ''}
        </text>`).join('');
      const more = table.columns.length > DIAGRAM.maxCols
        ? `<text x="12" y="${DIAGRAM.headH + 14 + shown.length * DIAGRAM.rowH}" class="db-erd-more">+ ${table.columns.length - DIAGRAM.maxCols} more fields</text>` : '';
      const count = counts[table.name];
      return `
        <g class="db-erd-box ${activeTable && activeTable.name === table.name ? 'is-active' : ''}" data-db-goto="${escapeHTML(table.name)}" tabindex="0" role="button" aria-label="Open ${escapeHTML(table.label)}">
          <rect x="${pos.x}" y="${pos.y}" width="${pos.w}" height="${pos.h}" rx="10"></rect>
          <text x="12" y="22" class="db-erd-title">${escapeHTML(table.name)}</text>
          <text x="${pos.w - 12}" y="22" text-anchor="end" class="db-erd-count">${count === null || count === undefined ? '' : `${count.toLocaleString()} rows`}</text>
          ${rowsHtml}${more}
        </g>`;
    }).join('');

    const lines = schema.relationships.map((rel) => {
      const from = positions[rel.from];
      const to = positions[rel.to];
      if (!from || !to) return '';
      const fromCx = from.x + from.w / 2;
      const fromCy = from.y + from.h / 2;
      const toCx = to.x + to.w / 2;
      const toCy = to.y + to.h / 2;
      let x1; let y1; let x2; let y2;
      if (to.x > from.x + from.w) { x1 = from.x + from.w; y1 = fromCy; x2 = to.x; y2 = toCy; }
      else if (to.x + to.w < from.x) { x1 = from.x; y1 = fromCy; x2 = to.x + to.w; y2 = toCy; }
      else if (to.y > from.y) { x1 = fromCx; y1 = from.y + from.h; x2 = toCx; y2 = to.y; }
      else { x1 = fromCx; y1 = from.y; x2 = toCx; y2 = to.y + to.h; }
      const bend = Math.max(28, Math.abs(x2 - x1) / 2);
      const path = x1 <= x2
        ? `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`
        : `M ${x1} ${y1} C ${x1 - bend} ${y1}, ${x2 + bend} ${y2}, ${x2} ${y2}`;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      return `
        <path d="${path}" class="db-erd-line" marker-end="url(#db-arrow)"></path>
        <text x="${mx}" y="${my - 4}" text-anchor="middle" class="db-erd-line-label">${escapeHTML(rel.column)}</text>`;
    }).join('');

    return `
      <section class="surface db-panel">
        <div class="db-diagram-head">
          <p class="text-muted-foreground">Every table, connected by its foreign keys. <strong>PK</strong> is a primary key, <strong>FK</strong> a foreign key. Click a box to open that table.</p>
          <span class="db-legend">
            <span><i class="fa-solid fa-key" aria-hidden="true"></i> primary key</span>
            <span><i class="fa-solid fa-link" aria-hidden="true"></i> foreign key</span>
            <span><i class="fa-regular fa-eye" aria-hidden="true"></i> view</span>
          </span>
        </div>
        <div class="db-diagram-wrap">
          <svg class="db-erd" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Entity relationship diagram">
            <defs>
              <marker id="db-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z"></path>
              </marker>
            </defs>
            ${lines}
            ${boxes}
          </svg>
        </div>
      </section>`;
  }

  // ------------------------------------------------------------ row editor

  function controlHtml(table, column, value, { forInsert = false } = {}) {
    const family = typeFamily(column);
    const name = escapeHTML(column.name);
    const id = `db-field-${column.name}`;
    const sensitive = SENSITIVE_COLUMNS.has(column.name);
    const autoPk = column.pk && column.default && forInsert;
    const locked = sensitive || (column.pk && !forInsert) || autoPk;

    if (family === 'boolean') {
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name}</label>
          <label class="db-toggle">
            <input type="checkbox" id="${id}" name="${column.name}" ${value ? 'checked' : ''} ${locked ? 'disabled' : ''}>
            <span class="db-toggle-track"><span class="db-toggle-thumb"></span></span>
            <span class="db-toggle-label">${value ? 'Yes' : 'No'}</span>
          </label>
          ${column.default ? `<span class="field-hint">Default: ${escapeHTML(column.default)}</span>` : ''}
        </div>`;
    }

    if (family === 'number') {
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name}</label>
          <input class="form-input" type="number" step="any" id="${id}" name="${column.name}" value="${escapeHTML(value ?? '')}" ${locked ? 'disabled' : ''}>
          ${column.default ? `<span class="field-hint">Default: ${escapeHTML(column.default)}</span>` : ''}
        </div>`;
    }

    if (family === 'datetime' || family === 'date') {
      const local = value ? new Date(value).toISOString().slice(0, family === 'date' ? 10 : 16) : '';
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name}</label>
          <input class="form-input" type="${family === 'date' ? 'date' : 'datetime-local'}" id="${id}" name="${column.name}" value="${escapeHTML(local)}" ${locked ? 'disabled' : ''}>
        </div>`;
    }

    if (family === 'json') {
      const text = value === null || value === undefined ? '' : (typeof value === 'string' ? value : JSON.stringify(value, null, 2));
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name} <span class="db-col-type">jsonb</span></label>
          <textarea class="form-textarea db-json" id="${id}" name="${column.name}" rows="4" spellcheck="false" ${locked ? 'disabled' : ''}>${escapeHTML(text)}</textarea>
          <span class="field-hint">Must be valid JSON. Leave empty for the default.</span>
        </div>`;
    }

    if (family === 'array') {
      const text = Array.isArray(value) ? value.join(', ') : (value || '');
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name} <span class="db-col-type">array</span></label>
          <input class="form-input" id="${id}" name="${column.name}" value="${escapeHTML(text)}" ${locked ? 'disabled' : ''}>
          <span class="field-hint">Comma-separated values.</span>
        </div>`;
    }

    if (column.fk && !locked) {
      const options = fkOptions[column.fk.table] || [];
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name}</label>
          <select class="form-select" id="${id}" name="${column.name}" ${locked ? 'disabled' : ''}>
            ${column.nullable ? `<option value="">— none —</option>` : ''}
            ${options.map((option) => `<option value="${escapeHTML(option.value)}" ${String(value) === String(option.value) ? 'selected' : ''}>${escapeHTML(option.label)}</option>`).join('')}
          </select>
          <span class="field-hint">References ${escapeHTML(column.fk.table)}.${escapeHTML(column.fk.column)}</span>
        </div>`;
    }

    if (isLongText(column)) {
      return `
        <div class="field">
          <label class="field-label" for="${id}">${name}</label>
          <textarea class="form-textarea" id="${id}" name="${column.name}" rows="5" ${locked ? 'disabled' : ''}>${escapeHTML(value ?? '')}</textarea>
        </div>`;
    }

    return `
      <div class="field">
        <label class="field-label" for="${id}">${name}${column.pk ? ' <span class="status-badge status-neutral">PK</span>' : ''}</label>
        <input class="form-input" id="${id}" name="${column.name}" value="${escapeHTML(value ?? '')}" ${locked ? 'disabled' : ''} ${sensitive ? 'type="password" autocomplete="off"' : ''}>
        ${sensitive ? '<span class="field-hint">Credential column — locked. Change it through the Users &amp; Roles page.</span>' : ''}
        ${autoPk ? `<span class="field-hint">Auto-generated (${escapeHTML(column.default)})</span>` : ''}
        ${column.default && !autoPk ? `<span class="field-hint">Default: ${escapeHTML(column.default)}</span>` : ''}
      </div>`;
  }

  function readForm(form, table, { forInsert }) {
    const payload = {};
    const errors = {};
    for (const column of table.columns) {
      const input = form.elements[column.name];
      if (!input || input.disabled) continue;
      const family = typeFamily(column);
      const raw = input.type === 'checkbox' ? input.checked : input.value;
      if (family === 'boolean') {
        payload[column.name] = Boolean(raw);
        continue;
      }
      const text = typeof raw === 'string' ? raw.trim() : raw;
      if (text === '' || text === null || text === undefined) {
        if (!column.nullable && !column.default && !column.pk) errors[column.name] = 'Required.';
        else if (forInsert && column.default) continue; // let the database default apply
        else payload[column.name] = column.nullable ? null : text;
        continue;
      }
      if (family === 'number') {
        const number = Number(text);
        if (!Number.isFinite(number)) { errors[column.name] = 'Must be a number.'; continue; }
        payload[column.name] = number;
      } else if (family === 'json') {
        try { payload[column.name] = JSON.parse(text); }
        catch (_) { errors[column.name] = 'Not valid JSON.'; }
      } else if (family === 'array') {
        payload[column.name] = text.split(',').map((item) => item.trim()).filter(Boolean);
      } else if (family === 'datetime' || family === 'date') {
        payload[column.name] = new Date(text).toISOString();
      } else {
        payload[column.name] = text;
      }
    }
    return { payload, errors };
  }

  async function openRowForm(existing = null) {
    const table = activeTable;
    if (!table || !isEditable(table)) return;
    const forInsert = !existing;
    // Make sure foreign-key pickers have their options before rendering.
    await Promise.all([...new Set(table.columns.filter((column) => column.fk).map((column) => column.fk.table))]
      .map((name) => loadFkOptions(name)));

    const modal = NC.components.openModal({
      title: forInsert ? `Add row to ${table.name}` : `Edit row in ${table.name}`,
      eyebrow: table.label,
      description: forInsert
        ? 'Fields with a database default can be left empty.'
        : `Primary key: ${pkLabel(table, existing)}`,
      size: 'lg',
      content: `
        <form id="db-row-form" class="form-stack" novalidate>
          ${table.columns.map((column) => controlHtml(table, column, existing ? existing[column.name] : null, { forInsert })).join('')}
        </form>`,
      footer: `
        <button type="button" class="btn btn-secondary" data-modal-close>Cancel</button>
        <button type="submit" form="db-row-form" class="btn btn-primary" data-db-save>
          <i class="fa-regular fa-floppy-disk" aria-hidden="true"></i>${forInsert ? 'Add row' : 'Save changes'}
        </button>`,
      onOpen: (modalRoot) => {
        const form = modalRoot.querySelector('#db-row-form');
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const { payload, errors } = readForm(form, table, { forInsert });
          if (Object.keys(errors).length) {
            NC.utils.validateFields(form, errors);
            return;
          }
          const button = modalRoot.querySelector('[data-db-save]');
          NC.utils.setButtonLoading(button, true, 'Saving…');
          try {
            await saveRow(table, existing, payload);
            NC.components.toast(forInsert ? 'Row added.' : 'Row saved.', 'success');
            NC.components.closeModal();
            await loadRows();
          } catch (error) {
            console.error(error);
            NC.components.toast(NC.api.userMessage(error, 'The row could not be saved.'), 'error');
          } finally {
            NC.utils.setButtonLoading(button, false);
          }
        });
      }
    });
    return modal;
  }

  // ---------------------------------------------------------- inline editing

  function startCellEdit(cell) {
    const table = activeTable;
    const columnName = cell.dataset.dbCell;
    const rowIndex = Number(cell.dataset.dbRow);
    const column = table.columns.find((item) => item.name === columnName);
    const row = rows[rowIndex];
    if (!column || !row || !columnEditable(table, column)) return;

    const family = typeFamily(column);
    if (family === 'json' || family === 'array' || isLongText(column)) {
      openRowForm(row);
      return;
    }
    if (family === 'boolean') {
      toggleBoolean(cell, row, column);
      return;
    }

    const current = row[column.name];
    const original = cell.innerHTML;
    const inputType = family === 'number' ? 'number' : (family === 'date' ? 'date' : (family === 'datetime' ? 'datetime-local' : 'text'));
    const inputValue = (family === 'datetime' || family === 'date') && current
      ? new Date(current).toISOString().slice(0, family === 'date' ? 10 : 16)
      : (current ?? '');
    cell.innerHTML = `<input class="form-input db-cell-input" type="${inputType}" step="any" value="${escapeHTML(inputValue)}" aria-label="Edit ${escapeHTML(column.name)}">`;
    const input = cell.querySelector('input');
    input.focus();
    input.select();

    let settled = false;
    const finish = async (commit) => {
      if (settled) return;
      settled = true;
      if (!commit) {
        cell.innerHTML = original;
        return;
      }
      let value = input.value.trim();
      if (family === 'number') {
        if (value === '') value = column.nullable ? null : 0;
        else value = Number(value);
        if (!Number.isFinite(value)) {
          NC.components.toast('That is not a number.', 'error');
          cell.innerHTML = original;
          return;
        }
      } else if (family === 'datetime' || family === 'date') {
        value = value ? new Date(value).toISOString() : null;
      } else if (value === '' && column.nullable) {
        value = null;
      }
      if (value === current) {
        cell.innerHTML = original;
        return;
      }
      cell.classList.add('is-saving');
      try {
        const saved = await patchRow(table, row, { [column.name]: value });
        Object.assign(row, saved || { [column.name]: value });
        NC.components.toast(`${column.name} updated.`, 'success');
        renderContent();
      } catch (error) {
        console.error(error);
        NC.components.toast(NC.api.userMessage(error, 'The cell could not be saved.'), 'error');
        cell.innerHTML = original;
        cell.classList.remove('is-saving');
      }
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      if (event.key === 'Escape') { event.preventDefault(); finish(false); }
      event.stopPropagation();
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (event) => event.stopPropagation());
  }

  async function toggleBoolean(cell, row, column) {
    const table = activeTable;
    const next = !row[column.name];
    cell.classList.add('is-saving');
    try {
      const saved = await patchRow(table, row, { [column.name]: next });
      Object.assign(row, saved || { [column.name]: next });
      NC.components.toast(`${column.name} set to ${next ? 'Yes' : 'No'}.`, 'success');
      renderContent();
    } catch (error) {
      console.error(error);
      NC.components.toast(NC.api.userMessage(error, 'The value could not be changed.'), 'error');
      cell.classList.remove('is-saving');
    }
  }

  // ----------------------------------------------------------------- export

  function exportCsv() {
    const table = activeTable;
    const visible = filteredRows();
    if (!visible.length) {
      NC.components.toast('Nothing to export.', 'warning');
      return;
    }
    const escape = (value) => {
      const text = value === null || value === undefined ? '' : fullValue(
        table.columns.find((column) => column.name === value.column) || { name: '' }, value.value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const header = table.columns.map((column) => escape({ column: column.name, value: column.name })).join(',');
    const lines = visible.map((row) => table.columns
      .map((column) => escape({ column: column.name, value: row[column.name] }))
      .join(','));
    const blob = new Blob([`\uFEFF${header}\n${lines.join('\n')}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${table.name}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    NC.components.toast(`${visible.length.toLocaleString()} rows exported.`, 'success');
  }

  // ---------------------------------------------------------------- binding

  function bindContent(content) {
    content.querySelectorAll('[data-db-tab]').forEach((button) => {
      button.addEventListener('click', () => {
        activeTab = button.dataset.dbTab;
        page = 1;
        syncUrl();
        renderContent();
      });
    });
    content.querySelectorAll('[data-db-goto]').forEach((node) => {
      node.addEventListener('click', () => selectTable(node.dataset.dbGoto, 'data'));
    });
    content.querySelectorAll('[data-db-retry]').forEach((button) => {
      button.addEventListener('click', loadRows);
    });

    if (NC.dbAccess && ['access', 'draft'].includes(activeTab)) NC.dbAccess.bind(activeTab, activeTable, content);

    const searchInput = content.querySelector('[data-db-search]');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
          const term = searchInput.value;
          query = term;
          page = 1;
          // The server searches every text column across the whole table, not
          // the fifty rows that happen to be loaded.
          loadRows().then(() => {
            const next = qs('[data-db-search]', root);
            if (next) {
              next.focus();
              next.setSelectionRange(next.value.length, next.value.length);
            }
          });
        }, 220);
      });
    }
    content.querySelector('[data-db-add]')?.addEventListener('click', () => openRowForm(null));
    content.querySelector('[data-db-import]')?.addEventListener('click', () => NC.dbData?.openImport(dataContext()));
    content.querySelector('[data-dbd-clear-filter]')?.addEventListener('click', () => {
      filters = {};
      filterLabel = '';
      page = 1;
      loadRows();
    });
    content.querySelectorAll('[data-db-fk]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        jumpToForeignKey(button);
      });
    });

    if (NC.dbData && activeTab === 'data') {
      // Selection is per page on purpose: a tick means "this row, here", and a
      // delete that silently reached rows the operator cannot see would be a
      // worse affordance than a smaller one.
      content.querySelectorAll('[data-db-select]').forEach((box) => {
        box.addEventListener('change', () => {
          const row = pageRows()[Number(box.dataset.dbSelect)];
          if (!row) return;
          const key = NC.dbData.selectionKey(activeTable, row);
          if (box.checked) selected.add(key);
          else selected.delete(key);
          renderContent();
        });
      });
      const selectAll = content.querySelector('[data-db-select-all]');
      selectAll?.addEventListener('change', () => {
        if (selectAll.checked) pageRows().forEach((row) => selected.add(NC.dbData.selectionKey(activeTable, row)));
        else selected.clear();
        renderContent();
      });
      NC.dbData.bindBulk(content, dataContext());
    }
    content.querySelector('[data-db-refresh]')?.addEventListener('click', loadRows);
    content.querySelector('[data-db-export]')?.addEventListener('click', exportCsv);

    content.querySelectorAll('[data-db-edit-row]').forEach((button) => {
      button.addEventListener('click', () => openRowForm(rows[Number(button.dataset.dbEditRow)]));
    });
    content.querySelectorAll('[data-db-delete-row]').forEach((button) => {
      button.addEventListener('click', async () => {
        const row = rows[Number(button.dataset.dbDeleteRow)];
        try {
          if (await removeRow(activeTable, row)) await loadRows();
        } catch (error) {
          console.error(error);
          NC.components.toast(NC.api.userMessage(error, 'The row could not be deleted.'), 'error');
        }
      });
    });
    content.querySelectorAll('[data-db-cell]').forEach((cell) => {
      cell.addEventListener('click', () => startCellEdit(cell));
      cell.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          startCellEdit(cell);
        }
      });
    });
    content.querySelectorAll('[data-page]').forEach((button) => {
      button.addEventListener('click', () => {
        const next = Number(button.dataset.page);
        if (Number.isFinite(next) && next >= 1) {
          page = next;
          loadRows();
        }
      });
    });
  }

  function bindSidebar() {
    const searchInput = qs('[data-db-table-search]', root);
    searchInput?.addEventListener('input', debounce(() => {
      const needle = searchInput.value.trim().toLocaleLowerCase();
      qsa('[data-db-table]', root).forEach((item) => {
        const table = schema.byName[item.dataset.dbTable];
        const haystack = `${table.name} ${table.label} ${table.group}`.toLocaleLowerCase();
        item.classList.toggle('hidden', Boolean(needle) && !haystack.includes(needle));
      });
      qsa('.db-group', root).forEach((group) => {
        const anyVisible = [...group.querySelectorAll('[data-db-table]')].some((item) => !item.classList.contains('hidden'));
        group.classList.toggle('hidden', !anyVisible);
      });
    }, 120));
    qsa('[data-db-table]', root).forEach((item) => {
      item.addEventListener('click', () => selectTable(item.dataset.dbTable, 'data'));
    });
  }

  function selectTable(name, tab = 'data') {
    const table = schema.byName[name];
    if (!table) return;
    activeTable = table;
    activeTab = tab;
    query = '';
    page = 1;
    rows = [];
    loadError = null;
    selected.clear();
    filters = {};
    filterLabel = '';
    syncUrl();
    qsa('[data-db-table]', root).forEach((item) => {
      const active = item.dataset.dbTable === name;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-current', active ? 'true' : 'false');
    });
    if (tab === 'data') loadRows();
    else renderContent();
  }

  /**
   * Follow a foreign key: `author_id = 6f2c…` becomes "show the profiles row
   * with that id". The value is used as an exact filter rather than a search
   * term, because a uuid is not a text column and a search would find nothing.
   */
  function jumpToForeignKey(button) {
    const targetTable = button.dataset.dbFkTable;
    const targetColumn = button.dataset.dbFkColumn;
    const value = button.dataset.dbFkValue;
    if (!targetTable || !targetColumn || !schema.byName[targetTable]) return;
    selectTable(targetTable, 'data');
    filters = { [targetColumn]: value };
    filterLabel = `${targetColumn} = ${value}`;
    page = 1;
    loadRows();
  }

  // ------------------------------------------------------------------ entry

  async function render(container, context = {}) {
    navigationId = context.navigationId || 0;
    root = container;
    const params = context.params || new URLSearchParams();
    activeTable = schema.byName[params.get('table')] || schema.byName.blogs;
    const known = ['data', 'schema', 'diagram']
      .concat((NC.dbAccess?.tabs || []).map((tab) => tab.id))
      .concat((NC.dbConsole?.tabs || []).map((tab) => tab.id));
    activeTab = known.includes(params.get('tab')) ? params.get('tab') : 'data';
    query = '';
    page = 1;
    rows = [];
    loadError = null;

    container.innerHTML = `
      ${NC.components.pageHeader({
        eyebrow: 'System',
        title: 'Database',
        description: 'Every table, every field — the architecture, the rows, and the relationships between them.',
        breadcrumb: [{ label: 'Database' }]
      })}
      <div class="db-stats" data-db-stats></div>
      ${NC.components.notice('This page skips the forms the Blogs, Forum and Reports pages provide, so use those for day-to-day work and this one for architecture, repairs and one-off fixes. Every write here is validated by the database and copied to Activity with its values before and after; views are read-only, the auth tables are locked, and credential columns are masked.', 'warning', 'fa-triangle-exclamation')}
      <div class="db-layout">
        ${sidebarHtml()}
        <div class="db-content" data-db-content>${NC.components.skeleton(6, 5)}</div>
      </div>`;

    bindSidebar();
    renderStats();
    renderSidebarCounts();
    if (activeTab === 'data') await loadRows();
    else renderContent();
    loadCounts();
  }

  NC.views.database = {
    render,
    /** Used by NC.dbAccess after a draft is kept or removed. */
    refreshTab() { renderContent(); },
    /** Used by NC.dbConsole to jump from a feature's table to its Schema tab. */
    selectTable(name, tab) { selectTable(name, tab); }
  };
})(window.NC);
