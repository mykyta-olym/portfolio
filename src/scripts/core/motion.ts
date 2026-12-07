const query = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');

/** Scroll scenes (pinned sections, the footer curtain) run on every screen tall enough to pin. */
export const scrollMotion = '(min-height: 480px) and (prefers-reduced-motion: no-preference)';

/* A phone scrolls past an element faster than a mouse wheel does, and 0.44 s with the lines
   landing almost at once finished before the reader saw it. Touch screens get a longer
   entrance with a visible line-by-line start; the lines still come to rest together. */
const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export const entranceDuration = touch ? 0.72 : 0.44;

/** Leave enough velocity to finish on the next frame when only a pixel or two remain. */
export function entranceEase(progress: number): number {
  return progress + 0.72 * progress * (1 - progress);
}

/** Stagger the start while bringing all elements in a group to rest together. */
export function entranceTiming(delay = 0, count = 1) {
  const stagger = count > 1 ? (touch ? Math.min(0.075, 0.3 / (count - 1)) : Math.min(0.026, 0.09 / (count - 1))) : 0;
  return {
    delay,
    stagger,
    duration: (index: number) => entranceDuration - delay - index * stagger,
    ease: entranceEase,
  };
}

export function reducedMotion(): boolean {
  return query?.matches ?? false;
}

export function coarsePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

/** Resolves once web fonts are ready, so measured line breaks match what is painted. */
export async function fontsReady(timeoutMs = 2500): Promise<void> {
  if (!('fonts' in document)) return;
  await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
}

export type Cleanup = () => void;
