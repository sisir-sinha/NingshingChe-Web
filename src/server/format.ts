/** Bengali numerals and dates, in one place so the API and the page agree. */
const DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

export const bn = (value: number | string): string =>
  String(value).replace(/[0-9]/g, (digit) => DIGITS[Number(digit)]);

export function dateBn(iso: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!match) return '';
  return `${MONTHS[Number(match[2]) - 1] ?? ''} ${bn(Number(match[3]))}, ${bn(match[1])}`;
}

export const nfc = (value: string | null | undefined): string => (value ?? '').normalize('NFC').trim();

/** PostgREST filter values are a grammar; strip what would break it. */
export function safeLike(value: string): string {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[,()%\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function plainText(html: string | null | undefined, max = 200): string {
  const text = String(html ?? '')
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trim()}…` : text;
}
