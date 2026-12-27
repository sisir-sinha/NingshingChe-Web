import { createRouter, type RouteRecordRaw, type RouterHistory } from 'vue-router';

/**
 * The same URLs the site has always had — articles keep /YYYY/MM/slug.kehem, so
 * nothing that is indexed or shared today breaks.
 */
const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('./pages/HomePage.vue') },
  { path: '/recent', name: 'recent', component: () => import('./pages/ListingPage.vue'), props: { mode: 'recent' } },
  {
    path: '/featured',
    alias: ['/ফিচার্ড'],
    name: 'featured',
    component: () => import('./pages/ListingPage.vue'),
    props: { mode: 'featured' },
  },
  { path: '/category/:name', name: 'category', component: () => import('./pages/ListingPage.vue'), props: (route) => ({ mode: 'category', name: String(route.params.name) }) },
  { path: '/tag/:name', name: 'tag', component: () => import('./pages/ListingPage.vue'), props: (route) => ({ mode: 'tag', name: String(route.params.name) }) },
  { path: '/author/:name', name: 'author', component: () => import('./pages/ListingPage.vue'), props: (route) => ({ mode: 'author', name: String(route.params.name) }) },
  { path: '/search', name: 'search', component: () => import('./pages/ListingPage.vue'), props: (route) => ({ mode: 'search', name: String(route.query.q ?? '') }) },
  { path: '/lekhok', name: 'authors', component: () => import('./pages/AuthorsPage.vue') },
  { path: '/pdf', name: 'books', component: () => import('./pages/BooksPage.vue') },
  { path: '/read_pdf/:id', name: 'book', component: () => import('./pages/BookReaderPage.vue') },
  { path: '/forum', name: 'forum', component: () => import('./pages/ForumPage.vue') },
  { path: '/forum/:id', name: 'topic', component: () => import('./pages/TopicPage.vue') },
  { path: '/music', name: 'music', component: () => import('./pages/MusicPage.vue') },
  { path: '/admin', name: 'admin', component: () => import('./pages/AdminPage.vue') },
  { path: '/:year(\\d{4})/:month(\\d{2})/:slug', name: 'article', component: () => import('./pages/ArticlePage.vue') },
  { path: '/about-us', name: 'about', component: () => import('./pages/StaticPage.vue'), props: { source: 'about' } },
  { path: '/contact', name: 'contact', component: () => import('./pages/StaticPage.vue'), props: { source: 'contact' } },
  { path: '/social-activities', name: 'social', component: () => import('./pages/StaticPage.vue'), props: { source: 'social' } },
  { path: '/blog_submission', name: 'submit', component: () => import('./pages/StaticPage.vue'), props: { source: 'submit' } },
  { path: '/privacy-policy', name: 'privacy', component: () => import('./pages/StaticPage.vue'), props: { source: 'privacy' } },
  { path: '/delete-account', name: 'delete-account', component: () => import('./pages/StaticPage.vue'), props: { source: 'delete-account' } },
  // Reader accounts are gone — readers browse anonymously now — so the old
  // account and media-adding pages send people to the staff console instead of
  // dead-ending on a 404. Bookmarks and search results keep working.
  { path: '/login', redirect: '/admin' },
  { path: '/register', redirect: '/admin' },
  { path: '/profile', redirect: '/admin' },
  { path: '/my-dashboard', redirect: '/admin' },
  { path: '/add-music', redirect: '/admin' },
  { path: '/add-book', redirect: '/admin' },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./pages/NotFoundPage.vue') },
];

export function createAppRouter(history: RouterHistory) {
  return createRouter({
    history,
    routes,
    scrollBehavior(to, from, saved) {
      if (saved) return saved;
      if (to.hash) return { el: to.hash, behavior: 'smooth' };
      if (to.path === from.path) return false;
      return { top: 0 };
    },
  });
}
