import { watchEffect } from 'vue';
import { recordMeta } from '../ssr-state';

/**
 * Titles, descriptions and canonical links per page.
 *
 * On the server the same call fills the document head that is sent with the
 * markup, so a crawler — or a link preview — sees the article's own title
 * instead of the site default. In the browser it updates the live head as
 * routes change.
 */
const ORIGIN = 'https://ningshingche.com';
const DEFAULT_TITLE = 'নিংশিং চে — বিষ্ণুপ্রিয়া মণিপুরি তথ্যকোষ';
const DEFAULT_DESCRIPTION =
  'ইমার ঠারে বিষ্ণুপ্রিয়া মণিপুরি সাহিত্য, সংস্কৃতি, ইতিহাস চর্চার অনলাইন প্লাটফর্ম নিংশিং চে';

export interface Meta {
  title: string;
  description?: string;
  image?: string;
  path?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  noindex?: boolean;
}

function resolveHeadOf(meta: Meta) {
  return {
    title: meta.title ? `${meta.title} | নিংশিং চে` : DEFAULT_TITLE,
    description: meta.description || DEFAULT_DESCRIPTION,
    canonical: `${ORIGIN}${meta.path ?? '/'}`,
    type: meta.type ?? 'website',
    image: meta.image,
    publishedTime: meta.publishedTime,
    noindex: meta.noindex,
  };
}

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

export function useMeta(source: () => Meta): void {
  if (import.meta.env.SSR) {
    // Registered, not evaluated: on the server the data behind the title may
    // still be loading, so the head is resolved after the tree has rendered.
    recordMeta(() => resolveHeadOf(source()));
    return;
  }

  watchEffect(() => {
    const head = resolveHeadOf(source());

    document.title = head.title;
    setMeta('meta[name="description"]', 'content', head.description);
    setMeta('meta[property="og:title"]', 'content', head.title);
    setMeta('meta[property="og:description"]', 'content', head.description);
    setMeta('meta[property="og:type"]', 'content', head.type);
    setMeta('meta[property="og:url"]', 'content', head.canonical);
    setMeta('link[rel="canonical"]', 'href', head.canonical);
    setMeta('meta[name="twitter:title"]', 'content', head.title);
    setMeta('meta[name="twitter:description"]', 'content', head.description);
    if (head.image) {
      setMeta('meta[property="og:image"]', 'content', head.image);
      setMeta('meta[name="twitter:image"]', 'content', head.image);
    }
    if (head.publishedTime) setMeta('meta[property="article:published_time"]', 'content', head.publishedTime);
  });
}
