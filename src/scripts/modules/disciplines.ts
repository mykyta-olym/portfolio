import { gsap, ScrollTrigger } from '@/scripts/core/gsap';
import { scrollMotion, type Cleanup } from '@/scripts/core/motion';

export function activeIndex(progress: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.floor(progress * count)));
}

export function initDisciplines(section: HTMLElement): Cleanup {
  const items = [...section.querySelectorAll<HTMLElement>('[data-discipline-item]')];
  const first = items[0];
  if (!first) return () => undefined;
  const media = gsap.matchMedia();
  // Every screen tall enough to pin: on a phone the list and the picture stack (Disciplines.astro).
  media.add(scrollMotion, () => {
    let active = first;
    active.classList.add('is-active');
    section.classList.add('is-pinned');
    const select = ({ progress }: ScrollTrigger): void => {
      const next = items[activeIndex(progress, items.length)];
      if (!next || next === active) return;
      active.classList.remove('is-active');
      next.classList.add('is-active');
      active = next;
    };
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: select,
      onRefresh: select,
    });
    return () => {
      trigger.kill();
      active.classList.remove('is-active');
      section.classList.remove('is-pinned');
    };
  });
  return () => media.revert();
}
