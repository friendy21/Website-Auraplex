'use client';

import { useEffect, useRef } from 'react';
import { getPerfTier } from '@/lib/hooks';

/**
 * HeroTunnel — the bespoke hero background: a receding perspective corridor
 * of concentric square rings on ink, with signal-coloured motes drifting
 * toward the vanishing point. It reads as "the mouth of the machine tunnel"
 * so the hero flows directly into the MachineHyperscroll beat below.
 *
 * One canvas, transform-cheap: rings are stroked rects scaled around centre;
 * motes are small additive dots. No video, no shader, no O(n²) connections.
 *
 * Perf tiers:
 *   full    — 14 rings + 70 motes, mouse parallax
 *   lite    — phones and low-power machines: 8 rings + 24 motes, no parallax,
 *             1x resolution at about 30 fps. Holds still while the page
 *             scrolls and settles on its last frame after LITE_RUN_MS.
 *   minimal — renders nothing (a static CSS gradient shows through instead)
 */
const SIGNAL = { r: 39, g: 150, b: 223 };

/** Drawing time (ms) after which the lite tier stops for good. */
const LITE_RUN_MS = 8000;
/** Lite tier: shortest gap (ms) between two frames, about 30 fps. */
const LITE_FRAME_MS = 30;
/** Lite tier: how long (ms) the page must be still before drawing resumes. */
const SCROLL_REST_MS = 200;

export function HeroTunnel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const mouse = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  useEffect(() => {
    const tier = getPerfTier();
    if (tier === 'minimal') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lite = tier === 'lite';
    const RING_COUNT = lite ? 8 : 14;
    const MOTE_COUNT = lite ? 24 : 70;
    const parallax = tier === 'full';

    const dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;

    function resize() {
      const parent = canvas!.parentElement;
      if (!parent) return;
      w = parent.clientWidth;
      h = parent.clientHeight;
      canvas!.width = w * dpr;
      canvas!.height = h * dpr;
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const motes = Array.from({ length: MOTE_COUNT }, () => ({
      a: Math.random() * Math.PI * 2, // angle around centre
      r: Math.random(), // 0..1 distance from centre (normalised)
      speed: Math.random() * 0.0016 + 0.0006,
      size: Math.random() * 1.6 + 0.4,
    }));

    let t0 = performance.now();
    // Time spent drawing, not wall-clock time, so the rings carry on from
    // where they stood after a pause instead of jumping.
    let clock = 0;

    function frame(now: number) {
      rafRef.current = requestAnimationFrame(frame);
      if (lite && now - t0 < LITE_FRAME_MS) return;
      const dt = Math.min(now - t0, 50);
      t0 = now;
      draw(dt);
      if (lite && clock >= LITE_RUN_MS) sync();
    }

    function draw(dt: number) {
      clock += dt;
      ctx!.clearRect(0, 0, w, h);

      // Vanishing point drifts slightly toward the cursor.
      if (parallax) {
        mouse.current.x += (mouse.current.tx - mouse.current.x) * 0.04;
        mouse.current.y += (mouse.current.ty - mouse.current.y) * 0.04;
      }
      const cx = w / 2 + mouse.current.x * 40;
      const cy = h * 0.52 + mouse.current.y * 30;
      const time = clock * 0.0001;

      // Receding rings — concentric squares scaling out from the vanishing
      // point. Each ring's phase cycles so the corridor appears to move.
      const maxDim = Math.hypot(w, h);
      for (let i = 0; i < RING_COUNT; i++) {
        const phase = ((i / RING_COUNT + time) % 1);
        const scale = phase * phase; // ease-in so rings accelerate outward
        const size = scale * maxDim;
        const alpha = Math.min(phase * 1.4, 1) * (1 - phase) * 0.5;
        if (alpha <= 0.002) continue;
        ctx!.strokeStyle = `rgba(${SIGNAL.r}, ${SIGNAL.g}, ${SIGNAL.b}, ${alpha})`;
        ctx!.lineWidth = 1;
        ctx!.strokeRect(cx - size / 2, cy - size / 2, size, size);
      }

      // Motes drifting outward from the vanishing point.
      for (const m of motes) {
        m.r += m.speed * dt;
        if (m.r > 1) {
          m.r = 0;
          m.a = Math.random() * Math.PI * 2;
        }
        const ease = m.r * m.r;
        const dist = ease * maxDim * 0.55;
        const x = cx + Math.cos(m.a) * dist;
        const y = cy + Math.sin(m.a) * dist * 0.7;
        const alpha = Math.min(m.r * 2, 1) * (1 - m.r) * 0.9;
        const sz = m.size * (0.4 + ease * 1.6);
        ctx!.beginPath();
        ctx!.arc(x, y, sz, 0, Math.PI * 2);
        ctx!.fillStyle = `rgba(${SIGNAL.r}, ${SIGNAL.g}, ${SIGNAL.b}, ${alpha})`;
        ctx!.fill();
      }
    }

    function onMove(e: PointerEvent) {
      mouse.current.tx = e.clientX / window.innerWidth - 0.5;
      mouse.current.ty = e.clientY / window.innerHeight - 0.5;
    }

    // Only draw while it can actually be seen: on screen, tab visible, and
    // not covered by the hero video once that is playing. A full-viewport
    // canvas at 2x DPR redrawn every frame for the whole session was the
    // single biggest source of scroll jank. The lite tier also leaves the
    // main thread to the scroll, and stops once its run time is used up.
    let onScreen = true;
    let videoCovering = false;
    let scrolling = false;
    let scrollRest: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    const sync = () => {
      const want =
        onScreen &&
        !videoCovering &&
        !scrolling &&
        !(lite && clock >= LITE_RUN_MS) &&
        document.visibilityState === 'visible';
      if (want && !running) {
        running = true;
        t0 = performance.now();
        rafRef.current = requestAnimationFrame(frame);
      } else if (!want && running) {
        running = false;
        cancelAnimationFrame(rafRef.current);
      }
    };

    const onScroll = () => {
      scrolling = true;
      sync();
      clearTimeout(scrollRest);
      scrollRest = setTimeout(() => {
        scrolling = false;
        sync();
      }, SCROLL_REST_MS);
    };

    // Resizing a canvas wipes it, and a phone resizes when its address bar
    // slides away, so repaint at once: the loop may already have stopped.
    const onResize = () => {
      resize();
      draw(0);
    };

    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      sync();
    });
    io.observe(canvas);

    const hero = canvas.closest('section') ?? document.body;
    const videoObserver = new MutationObserver(() => {
      videoCovering = !!hero.querySelector('[data-yt-status="playing"]');
      sync();
    });
    videoObserver.observe(hero, { subtree: true, attributes: true, attributeFilter: ['data-yt-status'] });

    resize();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', sync);
    if (lite) window.addEventListener('scroll', onScroll, { passive: true });
    if (parallax) window.addEventListener('pointermove', onMove, { passive: true });
    sync();

    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
      clearTimeout(scrollRest);
      io.disconnect();
      videoObserver.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
