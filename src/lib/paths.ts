/** Astro base, always with a trailing slash (`/` or `/foof/`). */
function basePrefix(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/** Prefix a root-relative path with the configured base. External and hash-only URLs stay as they are. */
export function withBase(path: string): string {
  if (!path) return path;
  if (path.startsWith('#') || path.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(path)) return path;
  const suffix = path.startsWith('/') ? path.slice(1) : path;
  const prefix = basePrefix();
  const combined = `${prefix}${suffix}`;
  const basePath = prefix.slice(0, -1);
  if (basePath && combined.startsWith(`${basePath}${basePath}`)) {
    return combined.slice(basePath.length);
  }
  return combined;
}

/** Pathname with the site base removed, for nav highlighting. */
export function stripBase(pathname: string): string {
  const prefix = basePrefix();
  const basePath = prefix === '/' ? '' : prefix.slice(0, -1);
  let path = pathname || '/';
  if (basePath && (path === basePath || path.startsWith(`${basePath}/`))) {
    path = path.slice(basePath.length) || '/';
  }
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path;
}
