import { gsap, ScrollTrigger } from '@/scripts/core/gsap';
import { entranceTiming, type Cleanup } from '@/scripts/core/motion';
import { playOnStage } from '@/scripts/core/stage';

export function initFooterReveal(footer: HTMLElement): Cleanup {
  const sentinel = document.querySelector<HTMLElement>('[data-footer-sentinel]');
  const parts = [...footer.querySelectorAll<HTMLElement>('.footer__mark, .footer__grid > *, .footer__bottom')];
  if (!sentinel || parts.length === 0) return () => undefined;
  const media = gsap.matchMedia();
  media.add(
    {
      curtain: '(min-width: 768px) and (min-height: 641px) and (pointer: fine)',
      animate: '(prefers-reduced-motion: no-preference)',
    },
    ({ conditions }) => {
      if (!conditions?.['animate']) return;
      if (!conditions?.['curtain']) {
        const stops = parts.map((part) =>
          playOnStage(part, gsap.from(part, { y: 16, opacity: 0, ...entranceTiming(), force3D: false, paused: true })),
        );
        return () => stops.forEach((stop) => stop());
      }

      footer.classList.add('has-curtain');
      gsap.fromTo(
        parts,
        { y: 36, opacity: 0.15 },
        {
          y: 0,
          opacity: 1,
          ease: 'none',
          force3D: false,
          scrollTrigger: {
            trigger: sentinel,
            start: 'top bottom',
            end: (self) => Math.min(self.start + footer.offsetHeight * 0.85, ScrollTrigger.maxScroll(window)),
            scrub: true,
            invalidateOnRefresh: true,
          },
        },
      );
      return () => footer.classList.remove('has-curtain');
    },
  );
  return () => media.revert();
}
