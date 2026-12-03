import { gsap } from '@/scripts/core/gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

const CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+=';

/** Drive the label from its fade so the last letter resolves with the group. */
export function prepareScramble(group: HTMLElement, duration: number) {
  const labels = [...group.querySelectorAll<HTMLElement>('[data-scramble]')];
  const widths = labels.map((label) => label.getBoundingClientRect().width);
  gsap.set(labels, { width: (index: number) => widths[index] ?? 0 });
  return {
    play: () => {
      labels.forEach((label, index) => {
        const delay = Math.min(0.06, index * 0.02);
        gsap.to(label, {
          duration: duration - delay,
          delay,
          scrambleText: { text: label.textContent ?? '', chars: CHARACTERS, speed: 0.6, tweenLength: false },
          ease: 'none',
          onComplete: () => gsap.set(label, { clearProps: 'width' }),
        });
      });
    },
    cleanup: () => {
      gsap.killTweensOf(labels);
      gsap.set(labels, { clearProps: 'width' });
    },
  };
}
