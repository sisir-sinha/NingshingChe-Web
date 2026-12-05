import { compressImage } from '../image-compression';
import { currentUser } from '../auth';
import { IMGBB_KEY } from '../config';
import { navigate } from '../router';
import { sb } from '../supabase';
import { SITE } from '../strings';
import { ensureTerms } from '../terms';
import type { View } from '../types';
import { B } from '../utils';
import { pageHead } from './listing';

const MAX = 200 * 1024 * 1024;
type Kind = 'music' | 'book';
const value = (data: FormData, key: string) => String(data.get(key) || '').trim();
const field = (name: string, label: string, extra = '') => `<label class="field"><span>${label}</span><input name="${name}" ${extra}></label>`;
const text = (name: string, label: string, limit: number) => `<label class="field"><span>${label}</span><textarea name="${name}" rows="4" maxlength="${limit}"></textarea></label>`;

/** The same Catbox-compatible API used by the Android reader, without credentials. */
function uploadSatoru(file: File, progress: (n: number) => void, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const body = new FormData(); body.append('reqtype', 'fileupload'); body.append('fileToUpload', file, file.name);
    const xhr = new XMLHttpRequest(); xhr.open('POST', 'https://upload.satoru.click/user/api.php'); xhr.timeout = 600000;
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) progress(Math.round(e.loaded / e.total * 100)); };
    xhr.onerror = () => reject(new Error('ফাইল আপলোড সার্ভারে পৌঁছানো যায়নি।'));
    xhr.onabort = () => reject(new Error('ফাইল আপলোড বাতিল হয়েছে।'));
    if (signal.aborted) { reject(new Error('ফাইল আপলোড বাতিল হয়েছে।')); return; }
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.ontimeout = () => reject(new Error('ফাইল আপলোডের সময় শেষ হয়েছে।'));
    xhr.onload = () => {
      const url = xhr.responseText.trim().split(/\s+/)[0];
      if (xhr.status < 200 || xhr.status >= 300 || !/^https:\/\/upload\.satoru\.click\/files\/[A-Za-z0-9_./-]+$/.test(url)) reject(new Error(`ফাইল আপলোড ব্যর্থ হয়েছে (${xhr.status})।`));
      else resolve(url);
    };
    xhr.send(body);
  });
}
async function uploadCover(file: File): Promise<{ url: string; deleteUrl: string }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) throw new Error('কভার ছবি JPG, PNG বা WEBP এবং সর্বোচ্চ ৮ এমবি হতে হবে।');
  const compressed = await compressImage(file);
  const data = new FormData(); data.append('image', compressed);
  const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_KEY)}`, { method: 'POST', body: data });
  const json = await res.json();
  if (!res.ok || !json.success || !/^https:\/\/i\.ibb\.co\//.test(json.data?.url || '')) throw new Error('কভার ছবি আপলোড করা যায়নি।');
  return { url: json.data.url, deleteUrl: json.data.delete_url || '' };
}
function sameUser(id: string, form: HTMLFormElement): void { if (!form.isConnected || currentUser()?.id !== id) throw new Error('অ্যাকাউন্ট বা পৃষ্ঠা পরিবর্তন হয়েছে। আবার চেষ্টা করুন।'); }

export function addMediaPage(kind: Kind): View {
  const user = currentUser(); const path = kind === 'music' ? '/add-music' : '/add-book';
  if (!user) { navigate(`${B}/login?next=${encodeURIComponent(path)}`, { replace: true }); return { title: SITE.name, html: '' }; }
  const isMusic = kind === 'music';
  const title = isMusic ? 'নতুন গান' : 'নতুন বই';
  return {
    title: `${title} | ${SITE.name}`,
    description: `${title} জমা দিন।`,
    html: `${pageHead(title, isMusic ? 'fa-solid fa-music' : 'fa-solid fa-book', title)}
      <section class="container container--narrow section"><form class="form form--card" data-add-media>
      <p class="upload-notice">${isMusic ? 'গান জমা দিলে তা প্রকাশিত হয়।' : 'বই সম্পাদক পর্যালোচনার পর প্রকাশিত হবে।'} ফাইল Satoru নামের তৃতীয় পক্ষের সার্ভারে রাখা হবে এবং লিংক জানা থাকলে অন্যরাও খুলতে পারেন। কেবল প্রকাশের অধিকার থাকা ফাইল দিন। সর্বোচ্চ ২০০ এমবি।</p>
      ${field('title', 'শিরোনাম *', 'type="text" required maxlength="250"')}
      <div class="form__row">${field('author', isMusic ? 'শিল্পী' : 'লেখক / সম্পাদক', 'type="text" maxlength="250"')}${field('edition', isMusic ? 'অ্যালবাম' : 'সংস্করণ', 'type="text" maxlength="200"')}</div>
      ${field('category', isMusic ? 'গানের ধরন' : 'বিভাগ', 'type="text" maxlength="200"')}
      ${isMusic ? `${text('description', 'বিবরণ', 10000)}${text('lyrics', 'গানের কথা', 30000)}${field('video', 'ভিডিও লিংক (ঐচ্ছিক)', 'type="url" maxlength="2048" placeholder="https://"')}
        <label class="field"><span>কভার ছবি (ঐচ্ছিক, ImgBB)</span><input type="file" name="cover" accept="image/jpeg,image/png,image/webp"></label>` : `<div class="form__row">${field('date', 'প্রকাশের তারিখ', 'type="date"')}${field('pages', 'পৃষ্ঠা সংখ্যা', 'type="number" min="0" max="1000000" step="1"')}</div>${text('description', 'বিবরণ', 10000)}<p class="upload-notice">বই জমার আগে প্রোফাইলে নামের প্রথম ও শেষ অংশ, ছবি, পরিচিতি, ফোন, ঠিকানা ও পরিচয় পূর্ণ করুন। <a href="${B}/profile">প্রোফাইল সম্পাদনা</a></p>`}
      <label class="field"><span>${isMusic ? 'অডিও ফাইল' : 'PDF ফাইল'} *</span><input type="file" name="file" required accept="${isMusic ? 'audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,audio/flac,.mp3,.m4a,.ogg,.wav,.webm,.flac' : 'application/pdf,.pdf'}"></label>
      <label><input type="checkbox" name="rights" required> আমার এই ফাইল প্রকাশের অধিকার ও প্রয়োজনীয় অনুমতি আছে। *</label>
      <progress class="upload-progress" max="100" value="0" data-progress hidden></progress><p class="form__note" role="status" data-status></p>
      <button type="submit" class="btn btn--primary btn--lg"><i class="fa-solid fa-upload" aria-hidden="true"></i> জমা দিন</button>
      <a href="${B}/my-dashboard">ড্যাশবোর্ডে ফিরে যান</a></form></section>`,
    mount(root) {
      const form = root.querySelector<HTMLFormElement>('[data-add-media]')!;
      const controller = new AbortController();
      const status = form.querySelector<HTMLElement>('[data-status]')!;
      const progress = form.querySelector<HTMLProgressElement>('[data-progress]')!;
      const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      const fileInput = form.querySelector<HTMLInputElement>('[name=file]')!;
      const coverInput = form.querySelector<HTMLInputElement>('[name=cover]');
      let fileUrl = '', cover: { url: string; deleteUrl: string } | null = null;
      let id = crypto.randomUUID();
      fileInput.addEventListener('change', () => { fileUrl = ''; id = crypto.randomUUID(); });
      coverInput?.addEventListener('change', () => { cover = null; });
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const data = new FormData(form); const file = fileInput.files?.[0];
        if (!file || !file.size || file.size > MAX) { status.textContent = 'ফাইল ২০০ এমবির বেশি বা খালি হতে পারবে না।'; return; }
        if (isMusic && !/\.(mp3|m4a|ogg|wav|webm|flac)$/i.test(file.name)) { status.textContent = 'সমর্থিত অডিও ফাইল বেছে নিন।'; return; }
        if (!isMusic && (!/\.pdf$/i.test(file.name) || await file.slice(0, 5).text() !== '%PDF-')) { status.textContent = 'সঠিক PDF ফাইল বেছে নিন।'; return; }
        const owner = user.id; const titleValue = value(data, 'title');
        if (!titleValue) { status.textContent = 'শিরোনাম লিখুন।'; return; }
        const video = value(data, 'video');
        if (video) { try { if (!['https:', 'http:'].includes(new URL(video).protocol)) throw 0; } catch { status.textContent = 'সঠিক ভিডিও লিংক দিন।'; return; } }
        button.disabled = true;
        form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea').forEach((el) => { el.disabled = true; });
        status.classList.remove('form__note--error');
        try {
          status.textContent = 'শর্ত যাচাই হচ্ছে…'; await ensureTerms(); sameUser(owner, form);
          if (!isMusic) {
            const ready = await sb.rpc('reader_book_submission_ready');
            if (ready.error) throw new Error(ready.error.hint === 'profile_required' ? 'বই জমা দিতে প্রোফাইলের প্রয়োজনীয় তথ্য ও ছবি সম্পূর্ণ করুন।' : ready.error.message);
          }
          sameUser(owner, form);
          if (!fileUrl) { progress.hidden = false; status.textContent = 'Satoru-তে ফাইল আপলোড হচ্ছে…'; fileUrl = await uploadSatoru(file, (n) => { progress.value = n; }, controller.signal); }
          sameUser(owner, form);
          if (isMusic && coverInput?.files?.[0] && !cover) { status.textContent = 'ImgBB-তে কভার আপলোড হচ্ছে…'; cover = await uploadCover(coverInput.files[0]); }
          sameUser(owner, form); status.textContent = 'তথ্য সংরক্ষণ হচ্ছে…';
          const size = Math.round(file.size / 1048576 * 100) / 100;
          if (isMusic) {
            const payload = { id, user_id: owner, title: titleValue, artist: value(data, 'author'), album: value(data, 'edition'), genre: value(data, 'category'), description: value(data, 'description'), lyrics: value(data, 'lyrics'), video_link: video, audio_url: fileUrl, thumbnail_url: cover?.url || '', imgbb_delete_url: cover?.deleteUrl || '', file_provider: 'url', file_storage_path: '', file_size_mb: size, duration_seconds: 0 };
            const result = await sb.from('music_tracks').insert(payload);
            if (result.error) {
              // A lost response can leave the insert committed. A matching own row
              // confirms it rather than creating a duplicate on retry.
              if (result.error.code !== '23505') throw result.error;
              const existing = await sb.from('music_tracks').select('id,user_id,audio_url,title,artist,album,genre,description,lyrics,video_link,thumbnail_url,file_size_mb').eq('id', id).eq('user_id', owner).maybeSingle();
              const fields = ['audio_url', 'title', 'artist', 'album', 'genre', 'description', 'lyrics', 'video_link', 'thumbnail_url', 'file_size_mb'] as const;
              if (existing.error || !existing.data || fields.some((field) => String(existing.data![field] ?? '') !== String(payload[field] ?? ''))) throw result.error;
            }
          } else {
            const result = await sb.rpc('submit_reader_book', { p_id: id, p_title: titleValue, p_author: value(data, 'author'), p_edition: value(data, 'edition'), p_category: value(data, 'category'), p_date: value(data, 'date') || null, p_pages: Number(value(data, 'pages') || 0), p_size_mb: size, p_description: value(data, 'description'), p_link: fileUrl });
            if (result.error) throw result.error;
          }
          sameUser(owner, form);
          form.innerHTML = `<div class="auth__sent" role="status"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><h2>${isMusic ? 'গান প্রকাশিত হয়েছে' : 'বই পর্যালোচনার জন্য জমা হয়েছে'}</h2><p>${isMusic ? 'গান মিউজিক বিভাগে পাওয়া যাবে।' : 'সম্পাদক যাচাই করার পর বই প্রকাশিত হবে।'}</p><a class="btn btn--primary" href="${B}/my-dashboard">আমার ড্যাশবোর্ড</a></div>`;
        } catch (err) {
          status.classList.add('form__note--error');
          status.textContent = err && typeof err === 'object' && 'message' in err ? String(err.message) : 'জমা দেওয়া যায়নি। আবার চেষ্টা করুন।';
          if (fileUrl) status.textContent += ' ফাইল আপলোড হয়েছে; একই ফর্মে আবার চেষ্টা করলে পুনরায় আপলোড করা হবে না।';
          button.disabled = false;
          form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea').forEach((el) => { el.disabled = false; });
        }
      });
      return () => controller.abort();
    },
  };
}
