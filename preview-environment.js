// Keep local Live Server/Vite preview separate from production offline caching.
export function isLocalPreview(hostname) {
  return ['localhost','127.0.0.1','[::1]','::1','0.0.0.0'].includes(String(hostname||'').toLowerCase());
}
export function legacyDestination(href) {
  const url = new URL(href);
  if (!/(?:\/|\/index\.html|\/404\.html)$/.test(url.pathname)) return '';
  const hash = url.hash.slice(1);
  const routes = {diary:'index.html#track', profile:'library.html', library:'library.html', daily:'discover.html', wrapped:'library.html'};
  if (hash === 'upcoming') {
    const to=new URL('calendar.html',url);to.search=url.search;return to.href;
  }
  if (!Object.hasOwn(routes,hash)) return '';
  const to = new URL(routes[hash],url);to.search=url.search;
  return to.href;
}
