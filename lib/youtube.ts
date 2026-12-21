/**
 * Pull a YouTube video id from any of the common URL forms (watch, youtu.be,
 * shorts, embed). Returns null for anything that doesn't parse — callers hide
 * the video surface in that case rather than render a broken iframe.
 */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(?:embed|shorts|v)\/([^/]+)/);
      if (m) return m[1];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * YouTube hqdefault thumbnail — always 4:3 (480x360) and always present for a
 * valid id. The gallery frame is aspect-[4/3], so the thumbnail covers it
 * without letterboxing.
 */
export function youtubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
