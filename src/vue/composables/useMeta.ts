import { watchEffect } from 'vue';

/**
 * Titles, descriptions and canonical links per page. The build also writes
 * static HTML for crawlers (scripts/social-meta.mjs), so this is for people and
 * for in-app sharing, not a replacement for that.
 */
const ORIGIN = 'https://ningshingche.com';

function setMeta(selector: string, attr: 'content' | 'href', value: string): void {
  let node = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (!node) {
    node = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    const name = /(?:name|property)="([^"]+)"/.exec(selector)?.[1];
    const rel = /rel="([^"]+)"/.exec(selector)?.[1];
    if (rel) node.setAttribute('rel', rel);
    else if (name) node.setAttribute(selector.includes('property=') ? 'property' : 'name', name);
    document.head.appendChild(node);
  }
  node.setAttribute(attr, value);
}

export interface Meta {
  title: string;
  description?: string;
  image?: string;
  path?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
}

export function useMeta(source: () => Meta): void {
  watchEffect(() => {
    const meta = source();
    const title = meta.title ? `${meta.title} | নিংশিং চে` : 'নিংশিং চে — বিষ্ণুপ্রিয়া মণিপুরি তথ্যকোষ';
    const description = meta.description || 'ইমার ঠারে বিষ্ণুপ্রিয়া মণিপুরি সাহিত্য, সংস্কৃতি, ইতিহাস চর্চার অনলাইন প্লাটফর্ম নিংশিং চে';
    const canonical = `${ORIGIN}${meta.path ?? '/'}`;
    document.title = title;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:type"]', 'content', meta.type ?? 'website');
    setMeta('meta[property="og:url"]', 'content', canonical);
    setMeta('link[rel="canonical"]', 'href', canonical);
    if (meta.image) {
      setMeta('meta[property="og:image"]', 'content', meta.image);
      setMeta('meta[name="twitter:image"]', 'content', meta.image);
    }
    if (meta.publishedTime) setMeta('meta[property="article:published_time"]', 'content', meta.publishedTime);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);
  });
}
