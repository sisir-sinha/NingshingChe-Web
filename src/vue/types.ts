/** What the API returns. The shapes are the contract between server and page. */
export interface Article {
  id: string;
  path: string;
  title: string;
  subtitle: string;
  category: string;
  date: string;
  iso: string;
  author: string;
  authorImage: string;
  tags: string[];
  image: string;
  excerpt: string;
  featured: boolean;
  slider: boolean;
  special: boolean;
  minutes: number;
  views: number;
}

export interface ArticleDetail extends Article {
  content: string;
  seoDescription: string;
}

export interface CategoryCount { name: string; slug: string; count: number }
export interface AuthorCount { name: string; image: string; count: number }
export interface Book {
  id: string; title: string; published: string; cover: string; file: string;
  author: string; pages: number; category: string; description: string;
}
export interface Track {
  id: string; title: string; artist: string; album: string; genre: string; audio: string;
  image: string; duration: number; lyrics: string; video: string; loves: number; views: number;
}
export interface Comment { id: string; name: string; text: string; date: string; picture: string; address: string }

export interface SiteSettings {
  site_title: string; site_description: string; logo_url: string; site_tagline: string;
  facebook_url: string; youtube_url: string; whatsapp_url: string; contact_email: string;
}

export interface HomePayload {
  sliders: Article[];
  featured: Article[];
  latest: Article[];
  special: Article[];
  categories: CategoryCount[];
  authors: AuthorCount[];
  books: Book[];
  settings: SiteSettings | null;
}

export interface ArticleList { items: Article[]; total: number; page: number; pages: number }

export interface AuthorProfile {
  id: string; name: string; role: string; image: string; bio: string; verified: boolean; location: string; count: number;
}

export interface ForumCategory { id: string; slug: string; title: string; description: string; locked: boolean }
export interface Discussion {
  id: string; categoryId: string; title: string; excerpt: string; author: string; official: boolean;
  views: number; replies: number; lastReplyAt: string; createdAt: string;
}
export interface ForumPayload { categories: ForumCategory[]; discussions: Discussion[] }
export interface Reply { id: string; body: string; author: string; official: boolean; createdAt: string; parentId: string; date: string }
export interface Topic {
  id: string; title: string; body: string; author: string; official: boolean; views: number; createdAt: string; replies: Reply[];
}
export interface StaffUser { id: string; username: string; name: string; role: string | null; permissions: string[] }
export interface LoginResponse { ok: boolean; token: string; tokenType: string; expiresIn: number; sessionExpiresAt: string | null; user: StaffUser }
