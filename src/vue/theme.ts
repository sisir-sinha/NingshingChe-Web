/** Light/dark, remembered per browser. The inline script in index.html sets the
    first paint; this keeps it in step when the visitor flips it. */
export function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme: 'light' | 'dark'): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('nc-theme', theme);
  } catch {
    /* nothing to remember in private mode */
  }
}

export function toggleTheme(): 'light' | 'dark' {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}
