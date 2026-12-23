export const APP_ROUTES = [
  'menu',
  'slots',
  'map',
  'trophies',
  'cutscenes',
  'options',
  'credits',
] as const;

export type AppRoute = (typeof APP_ROUTES)[number];

export function parseRouteHash(hash: string): AppRoute {
  const raw = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  return (APP_ROUTES as readonly string[]).includes(raw) ? (raw as AppRoute) : 'menu';
}

export function routeHash(route: AppRoute): string {
  return `#${route}`;
}

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/index\.html$/i, '/');
}

export function isPreviewPath(pathname: string): boolean {
  return /(?:^|\/)preview\/?$/i.test(normalizePathname(pathname));
}

export function appRootPath(pathname: string): string {
  const path = normalizePathname(pathname);
  const match = /^(.*)\/preview\/?$/i.exec(path);
  if (match) return match[1] ? `${match[1]}/` : '/';
  return path.endsWith('/') ? path : `${path}/`;
}

export function appBaseUrl(): string {
  return `${window.location.origin}${appRootPath(window.location.pathname)}`;
}

export function previewUrl(): string {
  return `${appBaseUrl()}preview`;
}

export function appQueryUrl(query: string): string {
  return `${appBaseUrl()}${query}`;
}

export function setRoute(route: AppRoute): void {
  if (typeof window === 'undefined') return;
  const hash = routeHash(route);
  if (window.location.hash === hash) return;
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${window.location.search}${hash}`,
  );
}
