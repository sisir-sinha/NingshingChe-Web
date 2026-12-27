<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api, staffToken, setStaffToken, ApiError } from '../api';
import { useMeta } from '../composables/useMeta';
import { bn } from '../../utils';
import type { StaffUser } from '../types';

/**
 * The secure console.
 *
 * Every read and write in this file travels as `Authorization: Bearer <token>`
 * to /api, which checks the signature, checks the role permission, and then
 * asks the database to re-check the session — so revoking a session stops a
 * live tab immediately. No database key exists in this bundle.
 */
useMeta(() => ({ title: 'কোষাধ্যক্ষ', path: '/admin', noindex: true }));

interface Column { name: string; type: string; pk?: boolean; nullable?: boolean }
interface Row { [key: string]: unknown }

/**
 * The console is a client-only page: it is personal, never cached, and its first
 * question — is there a token in this browser? — cannot be answered by a server.
 * Rendering it after mount keeps the served HTML identical for everyone.
 */
const ready = ref(false);
onMounted(() => { ready.value = true; });

const signedIn = ref(Boolean(staffToken()));
const user = ref<StaffUser | null>(null);
const username = ref('');
const password = ref('');
const remember = ref(false);
const busy = ref(false);
const message = ref('');
const flash = ref('');
const tables = ref<{ name: string; rows: number }[]>([]);
const activeTable = ref('');
const rows = ref<Row[]>([]);
const columns = ref<Column[]>([]);
const total = ref(0);
const search = ref('');
const readOnly = ref(false);
const audit = ref<Record<string, unknown>[]>([]);
const chosen = ref<Set<string>>(new Set());
const editing = ref<Row | null>(null);
const draft = ref<Record<string, string>>({});
const adding = ref(false);

const keyColumns = computed(() => columns.value.filter((column) => column.pk).map((column) => column.name));
const writable = computed(() => !readOnly.value);
const keyOf = (row: Row): Record<string, unknown> => {
  const key: Record<string, unknown> = {};
  for (const name of keyColumns.value) key[name] = row[name];
  return key;
};
const identity = (row: Row): string => JSON.stringify(keyColumns.value.map((name) => String(row[name] ?? '')));

function say(text: string, tone: 'ok' | 'bad' = 'ok'): void {
  message.value = '';
  flash.value = tone === 'ok' ? text : '';
  if (tone === 'bad') message.value = text;
  window.setTimeout(() => { flash.value = ''; }, 4000);
}

async function signIn(): Promise<void> {
  busy.value = true;
  message.value = '';
  try {
    const result = await api.login(username.value, password.value, remember.value);
    setStaffToken(result.token);
    user.value = result.user;
    signedIn.value = true;
    password.value = '';
    await loadSchema();
    await loadAudit();
  } catch (error) {
    message.value = error instanceof ApiError ? error.message : 'সাইন ইন করা যায়নি।';
  } finally {
    busy.value = false;
  }
}

async function loadSchema(): Promise<void> {
  try {
    const snapshot = (await api.schema()) as { tables?: { name: string; rows: number }[] };
    tables.value = (snapshot.tables ?? []).map((table) => ({ name: table.name, rows: Number(table.rows) || 0 }));
    if (!activeTable.value && tables.value.length) await openTable(tables.value[0].name);
  } catch (error) {
    say(error instanceof ApiError ? error.message : 'স্কিমা পড়া যায়নি।', 'bad');
  }
}

async function openTable(name: string): Promise<void> {
  activeTable.value = name;
  chosen.value = new Set();
  await loadRows();
}

async function loadRows(): Promise<void> {
  if (!activeTable.value) return;
  try {
    const payload = await api.adminRows(activeTable.value, { limit: 50, search: search.value });
    rows.value = (payload.rows ?? []) as Row[];
    columns.value = (payload.columns ?? []) as Column[];
    total.value = Number(payload.total) || 0;
    readOnly.value = Boolean(payload.read_only);
    chosen.value = new Set();
  } catch (error) {
    say(error instanceof ApiError ? error.message : 'সারি পড়া যায়নি।', 'bad');
  }
}

async function loadAudit(): Promise<void> {
  try { audit.value = await api.audit(); } catch { audit.value = []; }
}

async function signOut(): Promise<void> {
  try { await api.logout(); } catch { /* dropping the token anyway */ }
  setStaffToken(null);
  signedIn.value = false;
  user.value = null;
  tables.value = [];
  rows.value = [];
}

function toggle(row: Row): void {
  const id = identity(row);
  const next = new Set(chosen.value);
  if (next.has(id)) next.delete(id); else next.add(id);
  chosen.value = next;
}

function toggleAll(): void {
  chosen.value = chosen.value.size === rows.value.length ? new Set() : new Set(rows.value.map(identity));
}

async function removeChosen(): Promise<void> {
  const targets = rows.value.filter((row) => chosen.value.has(identity(row)));
  if (!targets.length) return;
  const typed = window.prompt(`মুছে ফেলতে "${activeTable.value}" লিখুন — ${targets.length} সারি যাবে:`);
  if (typed !== activeTable.value) { say('মুছে ফেলা হয়নি: নাম মেলেনি।', 'bad'); return; }
  await run('delete', targets.map((row) => ({ key: keyOf(row) })));
}

function openEdit(row: Row): void {
  editing.value = row;
  const values: Record<string, string> = {};
  for (const column of columns.value) {
    const value = row[column.name];
    values[column.name] = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
  draft.value = values;
}

function parse(column: Column, raw: string): unknown {
  const value = raw.trim();
  if (value === '') return null;
  if (column.type.includes('bool')) return value === 'true';
  if (column.type.includes('json')) return JSON.parse(value);
  if (column.type.includes('int') || column.type.includes('numeric')) return Number(value);
  return raw;
}

async function saveEdit(): Promise<void> {
  if (!editing.value) return;
  const values: Record<string, unknown> = {};
  try {
    for (const column of columns.value) {
      if (column.pk) continue;
      if (column.name === 'id') continue;
      values[column.name] = parse(column, draft.value[column.name] ?? '');
    }
  } catch {
    say('JSON হিসেবে পড়া যায়নি — একটি মান ভুল।', 'bad');
    return;
  }
  const key = keyOf(editing.value);
  editing.value = null;
  await run('update', [{ key, values }]);
}

async function saveNew(): Promise<void> {
  const values: Record<string, unknown> = {};
  try {
    for (const column of columns.value) {
      const raw = draft.value[column.name];
      if (raw === undefined || raw.trim() === '') continue;
      values[column.name] = parse(column, raw);
    }
  } catch {
    say('JSON হিসেবে পড়া যায়নি — একটি মান ভুল।', 'bad');
    return;
  }
  adding.value = false;
  await run('insert', [{ values }]);
}

async function run(action: 'insert' | 'update' | 'delete', payload: { key?: Record<string, unknown>; values?: Record<string, unknown> }[]): Promise<void> {
  busy.value = true;
  try {
    const result = await api.write(activeTable.value, action, payload);
    await loadRows();
    await loadAudit();
    const summary = result.summary;
    if (summary.failed) {
      say(`${summary.ok} লেখা হয়েছে, ${summary.failed} নাকচ হয়েছে (Activity দেখুন)।`, 'bad');
    } else {
      say(`${summary.ok} সারি ${action === 'delete' ? 'মুছে ফেলা হয়েছে' : 'সংরক্ষণ হয়েছে'}.`);
    }
  } catch (error) {
    say(error instanceof ApiError ? error.message : 'লেখা যায়নি।', 'bad');
  } finally {
    busy.value = false;
  }
}

function startAdd(): void {
  draft.value = {};
  for (const column of columns.value) {
    if (column.pk) continue;
    draft.value[column.name] = '';
  }
  adding.value = true;
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 60);
  return String(value).slice(0, 80);
}
</script>

<template>
  <div v-if="!ready" class="container page--gap">
    <h1 class="sr-only">কোষাধ্যক্ষ</h1>
    <div class="sk sk--title" style="width: 220px"></div>
    <div class="sk sk--line" style="width: 60%"></div>
    <div class="sk sk--input"></div>
    <div class="sk sk--input"></div>
  </div>

  <div v-else class="container page--gap">
    <header class="list-head">
      <h1 class="section-title"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i> কোষাধ্যক্ষ</h1>
      <p class="text-faint">ডেটাবেসের সম্পূর্ণ নিয়ন্ত্রণ — ব্রাউজারে কোনো ডেটাবেস কী নেই, শুধু একটি স্বল্পস্থায়ী টোকেন।</p>
    </header>

    <section v-if="!signedIn" class="card auth-card">
      <form class="form" @submit.prevent="signIn">
        <h2 class="card__title">সাইন ইন</h2>
        <label class="field"><span>ব্যবহারকারীর নাম</span><input v-model="username" autocomplete="username" required /></label>
        <label class="field"><span>পাসওয়ার্ড</span><input v-model="password" type="password" autocomplete="current-password" required /></label>
        <label class="check"><input v-model="remember" type="checkbox" /> মনে রাখুন</label>
        <button class="btn btn--primary btn--block" type="submit" :disabled="busy">
          <i :class="busy ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-right-to-bracket'" aria-hidden="true"></i>
          {{ busy ? 'অপেক্ষা করুন…' : 'সাইন ইন' }}
        </button>
        <p v-if="message" class="form__note form__note--error" role="alert">{{ message }}</p>
      </form>
    </section>

    <template v-else>
      <div class="admin-bar">
        <p v-if="user" class="admin-who">
          <i class="fa-solid fa-user-shield" aria-hidden="true"></i> {{ user.name }}
          <span class="chip">{{ user.role || 'staff' }}</span>
          <span class="chip">টোকেন {{ Math.round(900 / 60) }} মিনিটে শেষ হয়</span>
        </p>
        <button class="btn btn--ghost btn--sm" type="button" @click="signOut"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> সাইন আউট</button>
      </div>

      <p v-if="message" class="form__note form__note--error" role="alert">{{ message }}</p>
      <p v-if="flash" class="form__note" role="status"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> {{ flash }}</p>

      <div class="admin-grid">
        <nav class="admin-tables" aria-label="টেবিল">
          <button
            v-for="table in tables" :key="table.name" type="button" class="admin-table-link"
            :class="{ 'is-active': table.name === activeTable }" @click="openTable(table.name)"
          >
            {{ table.name }} <span class="count">{{ bn(table.rows) }}</span>
          </button>
        </nav>

        <div class="admin-rows">
          <div class="admin-toolbar">
            <form class="inline-search" @submit.prevent="loadRows">
              <input v-model="search" type="search" placeholder="সারিতে খুঁজুন…" />
              <button class="btn btn--ghost btn--sm" type="submit" aria-label="খুঁজুন"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></button>
            </form>
            <span class="text-faint">{{ activeTable }} · {{ bn(total) }} সারি</span>
            <span class="admin-actions">
              <button v-if="chosen.size && writable" class="btn btn--danger btn--sm" type="button" :disabled="busy" @click="removeChosen">
                <i class="fa-solid fa-trash" aria-hidden="true"></i> {{ chosen.size }} মুছুন
              </button>
              <button v-if="writable" class="btn btn--primary btn--sm" type="button" @click="startAdd">
                <i class="fa-solid fa-plus" aria-hidden="true"></i> নতুন সারি
              </button>
            </span>
          </div>

          <p v-if="readOnly" class="form__note"><i class="fa-solid fa-lock" aria-hidden="true"></i> এই টেবিল শুধু পড়া যায়।</p>

          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th><input type="checkbox" :checked="chosen.size === rows.length && rows.length > 0" aria-label="সব সারি" @change="toggleAll" /></th>
                  <th v-for="column in columns" :key="column.name">{{ column.name }}</th>
                  <th v-if="writable">—</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in rows" :key="index" :class="{ 'is-chosen': chosen.has(identity(row)) }">
                  <td><input type="checkbox" :checked="chosen.has(identity(row))" :aria-label="`সারি ${index + 1}`" @change="toggle(row)" /></td>
                  <td v-for="column in columns" :key="column.name">{{ cell(row[column.name]) }}</td>
                  <td v-if="writable">
                    <button class="icon-btn icon-btn--plain" type="button" :aria-label="`সারি ${index + 1} সম্পাদনা`" @click="openEdit(row)">
                      <i class="fa-solid fa-pen" aria-hidden="true"></i>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <section class="section">
        <h2 class="section-title">সাম্প্রতিক পরিবর্তন</h2>
        <ul v-if="audit.length" class="rows">
          <li v-for="entry in audit.slice(0, 10)" :key="String(entry.id)" class="row">
            <p class="row__title">{{ cell(entry.table_name) }} · {{ cell(entry.action) }}</p>
            <p class="row__meta"><span>{{ cell(entry.actor_name) }}</span><span>{{ cell(entry.created_at) }}</span></p>
          </li>
        </ul>
        <p v-else class="empty"><i class="fa-regular fa-clock" aria-hidden="true"></i> এখনো কোনো পরিবর্তন নেই।</p>
      </section>

      <div v-if="editing" class="admin-sheet" role="dialog" aria-modal="true" aria-label="সারি সম্পাদনা">
        <form class="card admin-form" @submit.prevent="saveEdit">
          <h2 class="card__title">সারি সম্পাদনা</h2>
          <label v-for="column in columns" :key="column.name" class="field">
            <span>{{ column.name }} <small class="text-faint">{{ column.type }}</small><i v-if="column.pk" class="fa-solid fa-key" aria-hidden="true"></i></span>
            <textarea v-model="draft[column.name]" rows="2" :disabled="column.pk" />
          </label>
          <div class="pill-row">
            <button class="btn btn--primary" type="submit" :disabled="busy">সংরক্ষণ</button>
            <button class="btn btn--ghost" type="button" @click="editing = null">বাতিল</button>
          </div>
        </form>
      </div>

      <div v-if="adding" class="admin-sheet" role="dialog" aria-modal="true" aria-label="নতুন সারি">
        <form class="card admin-form" @submit.prevent="saveNew">
          <h2 class="card__title">নতুন সারি · {{ activeTable }}</h2>
          <label v-for="column in columns" :key="column.name" class="field">
            <span>{{ column.name }} <small class="text-faint">{{ column.type }}</small></span>
            <textarea v-model="draft[column.name]" rows="2" :placeholder="column.name === keyColumns[0] ? 'খালি রাখলে ডেটাবেস তৈরি করবে' : ''" />
          </label>
          <div class="pill-row">
            <button class="btn btn--primary" type="submit" :disabled="busy">যোগ করুন</button>
            <button class="btn btn--ghost" type="button" @click="adding = false">বাতিল</button>
          </div>
        </form>
      </div>
    </template>
  </div>
</template>
