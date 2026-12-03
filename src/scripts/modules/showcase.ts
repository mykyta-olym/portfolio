import { gsap } from '@/scripts/core/gsap';
import { desktopScrollMotion, entranceEase, entranceTiming, type Cleanup } from '@/scripts/core/motion';
import { playOnStage } from '@/scripts/core/stage';

export function initShowcase(section: HTMLElement): Cleanup {
  const frame = section.querySelector<HTMLElement>('[data-showcase-frame]');
  const caption = section.querySelector<HTMLElement>('[data-showcase-caption]');
  const content = section.querySelector<HTMLElement>('[data-showcase-content]');
  if (!frame || !caption || !content) return () => undefined;
  const media = gsap.matchMedia();
  media.add(
    { desktop: desktopScrollMotion, animate: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' },
    ({ conditions }) => {
      if (conditions?.['reduce']) {
        section.classList.add('is-static');
        return () => section.classList.remove('is-static');
      }

      if (!conditions?.['desktop']) {
        const entrance = gsap.from(content, { y: 14, opacity: 0, ...entranceTiming(), force3D: false, paused: true });
        return playOnStage(content, entrance);
      }

      const endScale = 0.74;
      section.classList.add('is-pinned');
      gsap
        .timeline({
          defaults: { duration: 1, ease: 'none' },
          scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true },
        })
        .fromTo(frame, { scale: 1 }, { scale: endScale }, 0)
        // A centered frame moves down by half its loss in height. Keep the text at that edge.
        .fromTo(caption, { y: 0 }, { y: () => (frame.offsetHeight * (1 - endScale)) / 2, force3D: false }, 0)
        .fromTo(content, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.72, ease: entranceEase, force3D: false }, 0.28);
      return () => section.classList.remove('is-pinned');
    },
  );
  return () => media.revert();
}
