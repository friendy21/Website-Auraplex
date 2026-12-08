import { getTranslations } from 'next-intl/server';

type Props = {
  /** Raw YouTube URL — watch, youtu.be, shorts or embed form. */
  url: string;
  /** Product name, used in the iframe title for a11y. */
  name: string;
};

/**
 * Pull a YouTube video id from any of the common URL forms. Returns null for
 * anything that doesn't parse — the section hides itself in that case rather
 * than render a broken iframe.
 */
function youtubeId(url: string): string | null {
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
 * ProductVideo — optional YouTube section on /products/[slug]. Renders only
 * when the machine has a `video` URL in lib/catalog.ts MACHINE_VIDEOS and the
 * URL parses to a video id. Lazy-loaded iframe so the section costs nothing
 * on products with no video and nothing until scrolled into view otherwise.
 */
export async function ProductVideo({ url, name }: Props) {
  const id = youtubeId(url);
  if (!id) return null;
  const t = await getTranslations('products.detail.video');

  return (
    <section className="mx-auto max-w-[1600px] px-6 lg:px-12 py-24 border-t border-[color:var(--color-neutral-700)]">
      <div className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--color-signal)] mb-6">
        — {t('eyebrow')}
      </div>
      <h2 className="font-display text-3xl md:text-4xl tracking-[-0.02em] mb-8">
        {t('heading')}
      </h2>
      <div className="relative aspect-video overflow-hidden border border-[color:var(--color-neutral-700)] bg-[color:var(--color-neutral-800)]">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={t('iframeTitle', { name })}
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          loading="lazy"
          className="absolute inset-0 h-full w-full"
        />
      </div>
    </section>
  );
}
