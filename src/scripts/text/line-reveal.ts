import { SplitText } from 'gsap/SplitText';
import { gsap, ScrollTrigger } from '@/scripts/core/gsap';
import { entranceDuration, entranceTiming, fontsReady, reducedMotion, type Cleanup } from '@/scripts/core/motion';
import { entranceStart, entranceTrigger, playOnStage, whenStageReady } from '@/scripts/core/stage';
import { prepareScramble } from './scramble';

gsap.registerPlugin(SplitText);

/** Preserve nested markup and reflow even during an active reveal. */
export async function initLineReveals(scope: ParentNode = document): Promise<Cleanup> {
  const elements = [...scope.querySelectorAll<HTMLElement>('[data-reveal="lines"]')];
  if (reducedMotion()) {
    elements.forEach((element) => element.classList.add('is-done'));
    return () => undefined;
  }
  // Measure under the cover; only playback waits for its actual exit. Phones get the same
  // masked lines: autoSplit only re-splits on a width change, not when browser bars move.
  await fontsReady();
  let disposed = false;
  const splits = elements.map((element) => {
    const anchor = entranceTrigger(element);
    let played = false;
    let trigger: ScrollTrigger | null = null;
    let currentTween: gsap.core.Tween | null = null;
    return SplitText.create(element, {
      type: 'lines',
      aria: 'none',
      mask: 'lines',
      linesClass: 'line-slide',
      ignore: '[data-inline-pic]',
      autoSplit: true,
      onRevert: () => {
        trigger?.kill();
        currentTween = null;
      },
      onSplit(self) {
        element.classList.add('is-split');
        if (element.classList.contains('is-done')) return gsap.set(self.lines, { yPercent: 0 });
        gsap.set(self.lines, { yPercent: 110 });
        const tween = gsap.to(self.lines, {
          yPercent: 0,
          ...entranceTiming(Number(element.dataset['revealDelay'] ?? 0), self.lines.length),
          force3D: false,
          paused: !played,
          onComplete: () => element.classList.add('is-done'),
        });
        currentTween = tween;
        if (!played)
          trigger = ScrollTrigger.create({
            trigger: anchor,
            start: entranceStart(anchor),
            once: true,
            onEnter: () => {
              void whenStageReady().then(() => {
                if (disposed || currentTween !== tween) return;
                played = true;
                tween.play();
              });
            },
          });
        return tween;
      },
    });
  });
  return () => {
    disposed = true;
    splits.forEach((split) => split.revert());
  };
}

export async function initFadeReveals(scope: ParentNode = document): Promise<Cleanup> {
  const elements = [...scope.querySelectorAll<HTMLElement>('[data-reveal="fade"]')];
  if (reducedMotion()) {
    elements.forEach((element) => element.classList.add('is-done'));
    return () => undefined;
  }
  await fontsReady();
  const cleanups = elements.map((element) => {
    const delay = Number(element.dataset['revealDelay'] ?? 0);
    const motion = element.dataset['revealMotion'];
    const media = motion === 'media';
    const scramble = element.hasAttribute('data-scramble-group') ? prepareScramble(element, entranceDuration - delay) : undefined;
    gsap.set(element, { opacity: 0, y: motion === 'opacity' ? 0 : media ? 24 : 14, ...(media ? { scale: 0.98 } : {}) });
    const tween = gsap.to(element, {
      opacity: 1,
      y: 0,
      ...(media ? { scale: 1 } : {}),
      ...entranceTiming(delay),
      paused: true,
      force3D: false,
      onStart: () => scramble?.play(),
      onComplete: () => {
        element.classList.add('is-done');
        gsap.set(element, { clearProps: 'opacity,transform' });
      },
    });
    const stop = playOnStage(element, tween);
    return () => {
      stop();
      scramble?.cleanup();
    };
  });
  return () => {
    cleanups.forEach((cleanup) => cleanup());
  };
}
