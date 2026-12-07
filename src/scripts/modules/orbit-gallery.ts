// Keep the source's stacked entrance and fan-out. The two-sided cards explain a
// working process and pause for reading. On a wide screen they stay upright while orbiting.
// On a phone they follow the reference: large cards lie along a ring tilted back like a
// wheel, top towards the title, and the ring turns with time and with the scroll.
import { gsap, ScrollTrigger } from '@/scripts/core/gsap';
import { coarsePointer, entranceDuration, entranceEase, reducedMotion, type Cleanup } from '@/scripts/core/motion';
import { whenStageReady } from '@/scripts/core/stage';

/** How far a phone ring leans back, in degrees. */
const phoneTilt = 34;
/** Degrees the phone ring turns per pixel scrolled, on top of its own turn. */
const scrollTurnRate = 0.12;

export function initOrbitGallery(section: HTMLElement): Cleanup {
  const ring = section.querySelector<HTMLElement>('[data-orbit-ring]');
  const tilt = section.querySelector<HTMLElement>('[data-orbit-tilt]');
  const cards = [...section.querySelectorAll<HTMLButtonElement>('[data-orbit-card]')];
  const heading = section.querySelector<HTMLElement>('[data-orbit-heading]');
  if (!ring || !cards.length) return () => undefined;
  const reduce = reducedMotion();
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const phoneQuery = window.matchMedia('(max-width: 767px)');
  let timeline: gsap.core.Timeline | null = null;
  let spin: gsap.core.Tween | null = null;
  let visible = false;
  let built = false;
  let phone = false;
  let selected: HTMLButtonElement | null = null;
  let interactive = false;
  const resting = new Map<HTMLElement, { x: number; y: number; rotation?: string }>();
  // The ring's angle is its own turn plus what the scroll added on a phone.
  const turn = { time: 0 };
  let scrollTurn = 0;
  let lastScroll = window.scrollY;
  ring.inert = true;

  const ringAngle = (): number => turn.time + scrollTurn;
  const applyTurn = (): void => {
    const angle = ringAngle();
    gsap.set(ring, { rotation: angle });
    // A wide screen keeps every card upright for reading while the ring turns.
    if (!phone) gsap.set(cards, { rotation: -angle });
  };

  const expand = (card: HTMLButtonElement | null): void => {
    const timing = { duration: reduce ? 0 : entranceDuration, ease: entranceEase, overwrite: 'auto' as const };
    if (selected) {
      selected.setAttribute('aria-expanded', 'false');
      gsap.to(selected, { ...resting.get(selected), ...timing });
    }
    selected = card;
    section.classList.toggle('has-expanded', Boolean(card));
    // The open card faces the reader: the ring stops leaning back while it is read.
    if (phone && tilt) gsap.to(tilt, { rotationX: card ? 0 : phoneTilt, ...timing });
    if (card) {
      if (!resting.has(card)) resting.set(card, { x: Number(gsap.getProperty(card, 'x')), y: Number(gsap.getProperty(card, 'y')) });
      card.setAttribute('aria-expanded', 'true');
      gsap.to(card, { x: 0, y: 0, ...(phone ? { rotation: `${-ringAngle()}_short` } : {}), ...timing });
      const stage = section.querySelector<HTMLElement>('.orbit__stage');
      if (stage)
        gsap.to(window, {
          scrollTo: {
            y: stage.getBoundingClientRect().top + window.scrollY + stage.clientHeight / 2 - window.innerHeight / 2,
            autoKill: true,
          },
          duration: reduce ? 0 : entranceDuration,
          ease: entranceEase,
        });
    }
  };

  const updatePlayback = (): void => {
    const reading = cards.some(
      (card) =>
        card.matches(':focus-visible') || (hover.matches && card.matches(':hover')) || card.getAttribute('aria-expanded') === 'true',
    );
    // Include touch face fades and size changes, as well as desktop return flips.
    const turning = cards.some((card) => card.getAnimations({ subtree: true }).some((animation) => animation.playState === 'running'));
    spin?.paused(!visible || reading || turning || document.hidden);
    timeline?.paused(!visible || document.hidden);
  };
  const onClick = (event: Event): void => {
    if (!interactive) return;
    const card = (event.target as Element).closest<HTMLButtonElement>('[data-orbit-card]');
    if (!card) return;
    expand(selected === card ? null : card);
    updatePlayback();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !selected) return;
    expand(null);
    updatePlayback();
  };
  const onScroll = (): void => {
    const y = window.scrollY;
    const delta = y - lastScroll;
    lastScroll = y;
    // The ring holds still while a card is open, including the scroll that centres it.
    if (!phone || !interactive || !visible || selected || reduce) return;
    scrollTurn += delta * scrollTurnRate;
    applyTurn();
  };
  const build = (animate = true): void => {
    timeline?.kill();
    spin?.kill();
    if (selected) selected.setAttribute('aria-expanded', 'false');
    selected = null;
    section.classList.remove('has-expanded');
    section.classList.remove('is-interactive');
    interactive = false;
    ring.inert = true;
    gsap.killTweensOf(cards);
    gsap.set([ring, ...cards], { clearProps: 'all' });
    if (tilt) {
      gsap.killTweensOf(tilt);
      gsap.set(tilt, { clearProps: 'all' });
    }
    turn.time = 0;
    scrollTurn = 0;
    phone = phoneQuery.matches;
    const count = cards.length;
    const height = section.querySelector<HTMLElement>('.orbit__stage')?.clientHeight ?? window.innerHeight;
    const compact = coarsePointer() || window.innerWidth < 768;
    const radius = phone
      ? Math.min(window.innerWidth * 0.5, height * 0.3)
      : Math.min(window.innerWidth * (compact ? 0.36 : 0.32), height * 0.32, 390);
    const angle = (i: number): number => (i * Math.PI * 2) / count - Math.PI / 3;
    const positions = {
      x: (i: number) => radius * Math.cos(angle(i)),
      y: (i: number) => radius * Math.sin(angle(i)),
    };
    // A phone card lies along the ring with its top towards the title.
    const settle = (i: number): number => (phone ? (angle(i) * 180) / Math.PI - 90 : 0);
    cards.forEach((card, i) =>
      resting.set(card, { x: positions.x(i), y: positions.y(i), ...(phone ? { rotation: `${settle(i)}_short` } : {}) }),
    );
    gsap.set(cards, { opacity: 1, x: 0, y: 0, rotateX: 0, rotation: 0, scale: 1, transformOrigin: 'center center' });
    if (phone && tilt) gsap.set(tilt, { transformPerspective: 900, rotationX: animate ? 0 : phoneTilt });
    timeline = gsap.timeline();
    if (animate) {
      // The same stacked entrance on every screen. Phones play it a little faster, so the
      // ring is ready within one swipe.
      const cardHeight = cards[0]?.offsetHeight ?? 120;
      // The fan turns every card about one point below the stack. A phone fans its cards wide
      // around the title, like a hand of cards, instead of a tight pile.
      const fan = phone ? Math.min(radius * 0.55, 120) : compact ? 30 : 50;
      const lift = phone ? fan : fan + cardHeight / 2;
      const fanAngle = (i: number): number => (i * 360) / count;
      const spreadDuration = phone ? 0.9 : 0.64;
      timeline
        .from(cards, {
          y: window.innerHeight / 2 + 200,
          rotateX: -180,
          scale: phone ? 1.25 : compact ? 2 : 3,
          duration: 0.5,
          stagger: 0.1,
          ease: 'power1.out',
        })
        .set(cards, { transformOrigin: `center ${phone ? cardHeight / 2 + fan : lift}px` })
        .to(cards, { y: -lift, duration: 0.5, ease: 'power1.out' })
        .to(cards, { rotation: fanAngle, rotateY: 15, duration: 1, ease: 'power1.out' }, '<')
        .addLabel('spread');
      if (phone)
        // The phone cards end turned along the ring, so the pivot moves back to their centres
        // now, with the offset that keeps each card exactly where the fan left it.
        timeline.set(cards, {
          transformOrigin: 'center center',
          x: (i) => fan * Math.sin((fanAngle(i) * Math.PI) / 180),
          y: (i) => -fan * Math.cos((fanAngle(i) * Math.PI) / 180),
        });
      timeline
        .to(cards, { ...positions, rotation: settle, rotateY: 0, duration: spreadDuration, ease: entranceEase })
        // Reset the pivot only in the flat pose, where it cannot move a card.
        .set(cards, { transformOrigin: 'center center' });
      if (phone && tilt) timeline.to(tilt, { rotationX: phoneTilt, duration: spreadDuration, ease: entranceEase }, 'spread');
      if (heading) {
        if (phone)
          // The title comes into focus in the middle of the ring as the cards spread.
          timeline.fromTo(
            heading,
            { opacity: 0, filter: 'blur(24px)' },
            { opacity: 1, filter: 'blur(0px)', duration: 0.72, ease: 'power1.out', clearProps: 'filter' },
            'spread',
          );
        else
          timeline.fromTo(
            heading,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: entranceDuration, ease: entranceEase, force3D: false },
            `spread+=${spreadDuration - entranceDuration}`,
          );
      }
      if (compact) timeline.timeScale(1.25);
    } else {
      gsap.set(cards, { ...positions, rotation: settle });
      if (heading) gsap.set(heading, { opacity: 1, y: 0 });
    }
    timeline.add(() => {
      interactive = true;
      ring.inert = false;
      section.classList.add('is-interactive');
      lastScroll = window.scrollY;
      if (reduce) return;
      spin = gsap.to(turn, { time: 360, duration: phone ? 30 : 48, ease: 'none', repeat: -1, onUpdate: applyTurn });
      updatePlayback();
    });
    built = true;
  };

  if (reduce) {
    section.classList.add('is-static');
    build(false);
  }
  let disposed = false;
  // A restored scroll position can place the section in view under the page cover.
  const enter = reduce
    ? null
    : ScrollTrigger.create({
        trigger: section,
        start: 'top 60%',
        once: true,
        onEnter: () => void whenStageReady().then(() => !disposed && !built && build()),
      });
  const visibility = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => {
      visible = self.isActive;
      updatePlayback();
    },
  });
  let width = window.innerWidth;
  let height = window.innerHeight;
  let resizeTimer = 0;
  const onResize = (): void => {
    if (width === window.innerWidth && Math.abs(height - window.innerHeight) < 100) return;
    width = window.innerWidth;
    height = window.innerHeight;
    window.clearTimeout(resizeTimer);
    if (built) resizeTimer = window.setTimeout(() => build(false), 150);
  };
  for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout']) section.addEventListener(event, updatePlayback);
  section.addEventListener('transitionend', updatePlayback);
  section.addEventListener('transitioncancel', updatePlayback);
  section.addEventListener('click', onClick);
  section.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', updatePlayback);
  return () => {
    disposed = true;
    enter?.kill();
    visibility.kill();
    timeline?.kill();
    spin?.kill();
    gsap.killTweensOf(cards);
    if (tilt) gsap.killTweensOf(tilt);
    window.clearTimeout(resizeTimer);
    for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout']) section.removeEventListener(event, updatePlayback);
    section.removeEventListener('transitionend', updatePlayback);
    section.removeEventListener('transitioncancel', updatePlayback);
    section.removeEventListener('click', onClick);
    section.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', updatePlayback);
  };
}
