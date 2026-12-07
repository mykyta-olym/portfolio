// The footer sits under the page like a curtain: the page slides off it while its rows rise
// into place, tied to the scroll so the motion reverses on the way back. That only works while
// the footer's rows fit between the header and the bottom of the screen. A taller footer would
// leave its top rows under the header, so it gets the plain entrance instead.
import { gsap, ScrollTrigger } from '@/scripts/core/gsap';
import { coarsePointer, entranceTiming, type Cleanup } from '@/scripts/core/motion';
import { playOnStage } from '@/scripts/core/stage';

function fitsUnderHeader(footer: HTMLElement, firstRow: HTMLElement): boolean {
  const header = document.querySelector<HTMLElement>('[data-nav]');
  // offsetTop of a fixed element is its resting place, whatever the header is animating.
  const headerBottom = header ? header.offsetTop + header.offsetHeight : 0;
  return footer.offsetHeight - firstRow.offsetTop <= window.innerHeight - headerBottom;
}

export function initFooterReveal(footer: HTMLElement): Cleanup {
  const sentinel = document.querySelector<HTMLElement>('[data-footer-sentinel]');
  const parts = [...footer.querySelectorAll<HTMLElement>('.footer__mark, .footer__grid > *, .footer__bottom')];
  const [firstRow] = parts;
  if (!sentinel || !firstRow) return () => undefined;

  const curtainScene = (): Cleanup => {
    footer.classList.add('has-curtain');
    const context = gsap.context(() => {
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
    });
    return () => {
      context.revert();
      footer.classList.remove('has-curtain');
    };
  };

  const plainScene = (): Cleanup => {
    const stops: Cleanup[] = [];
    const context = gsap.context(() => {
      for (const part of parts) {
        stops.push(playOnStage(part, gsap.from(part, { y: 16, opacity: 0, ...entranceTiming(), force3D: false, paused: true })));
      }
    });
    return () => {
      stops.forEach((stop) => stop());
      context.revert();
    };
  };

  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', () => {
    let curtain: boolean | undefined;
    let stopScene: Cleanup = () => undefined;
    const update = () => {
      const fits = fitsUnderHeader(footer, firstRow);
      if (fits === curtain) return;
      curtain = fits;
      stopScene();
      stopScene = fits ? curtainScene() : plainScene();
    };
    update();

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    let width = window.innerWidth;
    const onResize = () => {
      // A phone's toolbars show and hide while the reader scrolls. That changes only the height
      // and must not swap the footer's scene halfway down the page.
      if (coarsePointer() && window.innerWidth === width) return;
      width = window.innerWidth;
      schedule();
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(footer);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      stopScene();
    };
  });
  return () => media.revert();
}
