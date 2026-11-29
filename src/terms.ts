import { currentUser } from './auth';
import { sb } from './supabase';
import { esc } from './utils';

/** The server owns the current version. Never record consent without showing it. */
export async function ensureTerms(): Promise<void> {
  const who = currentUser();
  if (!who) throw new Error('প্রথমে লগইন করুন।');
  const status = await sb.rpc('has_accepted_current_terms');
  if (status.error) throw new Error('শর্ত যাচাই করা যায়নি। আবার চেষ্টা করুন।');
  if (status.data === true) return;
  const [v, u] = await Promise.all([sb.rpc('current_terms_version'), sb.rpc('current_terms_url')]);
  if (v.error || u.error || typeof v.data !== 'string' || typeof u.data !== 'string') throw new Error('শর্ত লোড করা যায়নি।');
  let url: URL;
  try { url = new URL(u.data); if (url.protocol !== 'https:') throw new Error(); } catch { throw new Error('শর্তের ঠিকানা সঠিক নয়।'); }
  const agreed = await new Promise<boolean>((resolve) => {
    const dialog = document.createElement('dialog'); dialog.className = 'terms-dialog';
    dialog.innerHTML = `<form method="dialog"><h2>ব্যবহারের শর্ত</h2><p>লেখা, মন্তব্য, গান বা বই জমা দেওয়ার আগে অনুগ্রহ করে <a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">সম্পূর্ণ ব্যবহারের শর্ত পড়ুন</a>।</p><p>আপলোড করা কন্টেন্টের অধিকার ও প্রকাশের অনুমতি আপনার থাকতে হবে।</p><div class="pill-row"><button class="btn btn--ghost" value="cancel">বাতিল</button><button class="btn btn--primary" value="accept">পড়েছি ও সম্মত</button></div></form>`;
    document.body.appendChild(dialog);
    dialog.addEventListener('close', () => { const accepted = dialog.returnValue === 'accept'; dialog.remove(); resolve(accepted); }, { once: true });
    dialog.showModal();
  });
  if (!agreed) throw new Error('জমা দিতে ব্যবহারের শর্তে সম্মতি প্রয়োজন।');
  if (currentUser()?.id !== who.id) throw new Error('অ্যাকাউন্ট পরিবর্তন হয়েছে। আবার চেষ্টা করুন।');
  const result = await sb.rpc('accept_terms_version', { p_terms_version: v.data });
  if (result.error) throw new Error('সম্মতি সংরক্ষণ করা যায়নি। শর্ত পরিবর্তিত হয়ে থাকলে আবার চেষ্টা করুন।');
}
