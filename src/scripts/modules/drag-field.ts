// The reference's Infinite Drag Image pattern: wrapped textured planes, curvature and
// a 500 -> 450 camera move during a drag. Source and adaptations are in ASSETS.md.
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { damp } from '@/lib/math';
import { coarsePointer, entranceTiming, reducedMotion, type Cleanup } from '@/scripts/core/motion';
import { gsap } from '@/scripts/core/gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { playOnStage, whenStageReady } from '@/scripts/core/stage';

gsap.registerPlugin(Draggable, InertiaPlugin);

function revealFallback(field: HTMLElement): Cleanup {
  field.classList.add('is-static');
  field.dataset['fieldState'] = 'static';
  field.removeAttribute('data-cursor');
  let disposed = false;
  const cleanups: Cleanup[] = [];
  field.querySelectorAll<HTMLImageElement>('[data-field-tile] img').forEach((image, index) => {
    void image
      .decode()
      .then(() => {
        if (disposed) return;
        const tile = image.closest<HTMLElement>('[data-field-tile]');
        if (!tile) return;
        const entrance = gsap
          .timeline({ paused: true })
          .to(tile, { opacity: 1, ...entranceTiming(index * 0.01) }, 0)
          .fromTo(image, { y: 12, scale: 0.98 }, { y: 0, scale: 1, ...entranceTiming(index * 0.01) }, 0);
        cleanups.push(playOnStage(field, entrance));
      })
      .catch(() => undefined);
  });
  return () => {
    disposed = true;
    cleanups.forEach((cleanup) => cleanup());
  };
}

export function initDragField(field: HTMLElement): Cleanup {
  if (reducedMotion()) {
    field.classList.add('is-static');
    return () => undefined;
  }
  const images = [...field.querySelectorAll<HTMLImageElement>('[data-field-tile] img')];
  const title = field.querySelector<HTMLElement>('[data-field-title]');
  const copy = field.querySelector<HTMLElement>('[data-field-copy]');
  const hint = field.querySelector<HTMLElement>('[data-field-hint]');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context || images.length === 0) {
    return revealFallback(field);
  }
  field.dataset['fieldState'] = 'preparing';
  field.removeAttribute('data-cursor');
  canvas.dataset['fieldCanvas'] = '';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return revealFallback(field);
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 1500);
  camera.position.z = 500;
  // The photographs pass over the heading while the field moves, as in the reference.
  field.append(canvas);
  const planes: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  const base: { x: number; y: number }[] = [];
  const normal = new Vector3();
  const front = new Vector3(0, 0, 1);
  const rotation = new Quaternion();
  const touch = coarsePointer();
  let gridW = 1,
    gridH = 1,
    radius = 1;
  let disposed = false,
    failed = false,
    visible = true,
    frame = 0,
    previous = 0;
  let dragging = false;
  // A finger is dragging the field (the mouse sets `dragging`).
  let swiping = false;
  let interactive = false;
  const glide = { x: 0, y: 0 };
  let targetX = 0,
    targetY = 0,
    offsetX = 0,
    offsetY = 0;
  let curve = 0;
  const intro = { progress: 0 };
  let entranceCleanup: Cleanup | undefined;
  let fallbackCleanup: Cleanup | undefined;
  let titleX = 0,
    titleY = 0,
    titleLimitX = 0,
    titleLimitY = 0,
    titleBlur = 0;
  let copyQueued = false;
  let copyDeadline = 0;
  const copyEntrance = { opacity: 1, y: 0, ...entranceTiming(), force3D: false, clearProps: 'opacity,transform' };
  if (copy) {
    gsap.set(copy, { opacity: 0, y: 14 });
    void whenStageReady().then(() => {
      if (copyQueued || disposed || failed) return;
      // Keep the text available on devices where decoding the field takes longer than the cover.
      copyDeadline = window.setTimeout(() => {
        copyQueued = true;
        gsap.to(copy, copyEntrance);
      }, 220);
    });
  }
  const resetTitle = (): void => {
    window.clearTimeout(copyDeadline);
    if (copy) {
      gsap.killTweensOf(copy);
      gsap.set(copy, { clearProps: 'opacity,transform' });
    }
    if (title) gsap.set(title, { clearProps: 'transform,filter' });
  };

  const measure = (): void => {
    const width = field.clientWidth,
      height = field.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    radius = Math.min(width, height) * 1.2;
    titleLimitX = Math.min(width * 0.12, 110);
    titleLimitY = Math.min(height * 0.1, 58);
    const count = images.length;
    const ratio = (i: number): number => {
      const image = images[i % count];
      return image && image.width ? image.height / image.width : 0.75;
    };
    if (width < 768 && height > width) {
      // The caption plus breathing room above and below it, as a share of the view height.
      layoutCompact(width / height, ratio, ((copy?.offsetHeight ?? 0) + 72) / height);
      return;
    }
    const planeW = width <= 1024 ? 135 : 200;
    const cellW = planeW * 1.12;
    const cellH = Math.max(...images.map((_, i) => planeW * ratio(i))) + planeW * 0.12;
    gridW = 4 * cellW;
    gridH = Math.ceil(count / 4) * cellH;
    planes.forEach((plane, i) => {
      plane.visible = i < count;
      plane.geometry.dispose();
      plane.geometry = new PlaneGeometry(planeW, planeW * ratio(i));
      // Bounded offsets leave breathing room between the photographs.
      base[i] = { x: ((i % 4) + 0.5) * cellW + Math.sin(i * 7) * 5, y: (Math.floor(i / 4) + 0.5) * cellH + Math.cos(i * 3) * 5 };
    });
  };
  /* A portrait phone, laid out like the reference: two columns of large photographs, a third
     of the screen wide each, with plenty of black between them and between the photographs.
     The grid has four columns of four photographs. The two columns on screen at rest show
     all eight photographs once; the copies sit two columns away, so a photograph never
     appears twice on the screen while the field is dragged. At rest every column leaves a
     clear band across the middle, where the caption sits, each with its photographs at a
     slightly different height around it. */
  const layoutCompact = (aspect: number, ratio: (i: number) => number, bandShare: number): void => {
    const count = images.length;
    const half = Math.ceil(count / 2);
    const columns = 4;
    const viewH = 2 * 500 * Math.tan((camera.fov * Math.PI) / 360);
    const viewW = viewH * aspect;
    const tileW = viewW * 0.355;
    const planeW = tileW / 0.6;
    const cellW = viewW * 0.62;
    const band = viewH * bandShare;
    // wrap() centres the grid, so columns 1 and 2 are the pair on screen at rest. They hold
    // the two halves of the set; columns 0 and 3 hold the copies in another order.
    const photoAt = (column: number, row: number): number => {
      const turn = column === 0 || column === 3 ? 2 : 0;
      const first = column === 1 || column === 3 ? 0 : half;
      return (first + ((row + turn) % half)) % count;
    };
    const planeAt = (column: number, row: number): number => photoAt(column, row) + (column === 0 || column === 3 ? count : 0);
    // Extra room around the caption per column, and how much of it sits above the caption.
    const bandExtra = [0.06, 0.02, 0.08, 0.04].map((share) => share * viewH);
    const bandAbove = [0.5, 0.2, 0.8, 0.3];
    const totals = [...Array(columns).keys()].map((column) =>
      [...Array(half).keys()].reduce((sum, row) => sum + tileW * ratio(photoAt(column, row)), 0),
    );
    const minGap = viewH * 0.09;
    const tallest = Math.max(...images.map((_, i) => tileW * ratio(i)));
    gridW = columns * cellW;
    // A column is taller than the view by its tallest photograph, so the photograph that wraps
    // round from one edge to the other while the field is dragged is always out of sight.
    gridH = Math.max(
      viewH + tallest + minGap,
      ...totals.map((total, column) => total + band + (bandExtra[column] ?? 0) + (half - 1) * minGap),
    );
    planes.forEach((plane) => (plane.visible = false));
    for (let column = 0; column < columns; column += 1) {
      const extra = bandExtra[column] ?? 0;
      const gap = (gridH - (totals[column] ?? 0) - band - extra) / Math.max(1, half - 1);
      // gridH / 2 is the middle of the screen: start just above the band and come back round
      // to just below it.
      let y = gridH / 2 + band / 2 + extra * (bandAbove[column] ?? 0.5);
      for (let row = 0; row < half; row += 1) {
        const photo = photoAt(column, row);
        const index = planeAt(column, row);
        const plane = planes[index];
        if (!plane) continue;
        const height = tileW * ratio(photo);
        plane.visible = true;
        plane.geometry.dispose();
        plane.geometry = new PlaneGeometry(planeW, planeW * ratio(photo));
        base[index] = { x: (column + 0.5) * cellW, y: y + height / 2 };
        y += height + gap;
      }
    }
  };
  const wrap = (value: number, size: number): number => (((value % size) + size) % size) - size / 2;
  const render = (now: number): void => {
    const dt = previous ? gsap.utils.clamp(0.001, 0.064, (now - previous) / 1000) : 1 / 60;
    previous = now;
    const stepX = (targetX - offsetX) * damp(21, dt);
    const stepY = (targetY - offsetY) * damp(21, dt);
    offsetX += stepX;
    offsetY += stepY;
    const held = dragging || swiping;
    curve += ((held ? 1 : 0) - curve) * damp(13, dt);
    camera.position.z += ((held ? 450 : 500) - camera.position.z) * damp(7, dt);
    planes.forEach((plane, i) => {
      const position = base[i];
      if (!position) return;
      const x = wrap(position.x + offsetX * 0.8, gridW);
      const y = wrap(position.y - offsetY * 0.8, gridH);
      const nx = x / (gridW / 2),
        ny = y / (gridH / 2);
      const distance = Math.hypot(nx, ny);
      const z = radius * 0.2 * curve * 0.45 * Math.max(0, 1 - distance * 0.9);
      plane.position.set(x, y + (1 - intro.progress) * 14, plane.position.z + (z - plane.position.z) * damp(6, dt));
      normal
        .set(nx, ny, 1)
        .normalize()
        .lerp(front, 1 - Math.max(0, 1 - distance * 0.8) * curve);
      rotation.setFromUnitVectors(front, normal.normalize());
      plane.quaternion.slerp(rotation, damp(3 + curve * 6, dt));
      plane.scale.setScalar(0.6 * (0.96 + intro.progress * 0.04));
    });
    if (title) {
      // Heading and photographs use the same rendered displacement through release and inertia.
      const nextX = gsap.utils.clamp(-titleLimitX, titleLimitX, titleX + stepX * 0.28);
      const nextY = gsap.utils.clamp(-titleLimitY, titleLimitY, titleY + stepY * 0.23);
      // The blur follows the field, so the heading stays soft while photographs pass over it
      // even after it has reached the end of its own travel.
      const speed = Math.hypot(stepX * 0.28, stepY * 0.23) / dt;
      titleX = nextX;
      titleY = nextY;
      titleBlur += (Math.min(4.5, speed * 0.018) - titleBlur) * damp(23, dt);
      title.style.transform = titleX || titleY ? `translate(${titleX.toFixed(2)}px, ${titleY.toFixed(2)}px)` : '';
      title.style.filter = titleBlur > 0.05 ? `blur(${titleBlur.toFixed(2)}px)` : '';
    }
    renderer.render(scene, camera);
    const moving =
      held ||
      Math.hypot(targetX - offsetX, targetY - offsetY) > 0.02 ||
      titleBlur > 0.05 ||
      curve > 0.001 ||
      Math.abs(camera.position.z - 500) > 0.05;
    frame = moving && visible && !document.hidden ? requestAnimationFrame(render) : 0;
  };
  const kick = (): void => {
    if (!frame && visible && !document.hidden && !disposed && !failed && planes.length) {
      previous = 0;
      frame = requestAnimationFrame(render);
    }
  };
  const stop = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  // A mobile GPU may reclaim the context while the tab is backgrounded.
  // Keep the decoded HTML photographs instead of leaving a blank canvas.
  const onContextLost = (): void => {
    if (failed || disposed) return;
    failed = true;
    interactive = false;
    swiping = false;
    gsap.killTweensOf(glide);
    entranceCleanup?.();
    stop();
    canvas.hidden = true;
    field.classList.remove('has-webgl');
    drag?.disable();
    resetTitle();
    fallbackCleanup = revealFallback(field);
  };
  canvas.addEventListener('webglcontextlost', onContextLost);
  const dragRate = 1.2;
  const resistance = 1800;
  // A detached proxy lets Draggable own pointer capture and inertia without moving the canvas.
  const proxy = document.createElement('div');
  const syncDrag = function (this: Draggable): void {
    targetX = this.x * dragRate;
    targetY = this.y * dragRate;
    kick();
  };
  // The mouse drags through Draggable; a finger uses the touch listeners below.
  const drag: Draggable | undefined = touch
    ? undefined
    : Draggable.create(proxy, {
        trigger: field,
        type: 'x,y',
        inertia: true,
        throwResistance: resistance,
        maxDuration: 1.1,
        minimumMovement: 3,
        zIndexBoost: false,
        cursor: 'grab',
        activeCursor: 'grabbing',
        onPress() {
          dragging = true;
          field.classList.add('is-dragging');
          kick();
        },
        onDragStart() {
          field.classList.add('has-dragged');
        },
        onDrag: syncDrag,
        onThrowUpdate: syncDrag,
        onRelease() {
          dragging = false;
          field.classList.remove('is-dragging');
          kick();
        },
      })[0];
  drag?.disable();
  /* A finger drags the field in both directions for the whole gesture, at the mouse's rate,
     and throws it with the same resistance when it lifts. The field keeps
     `touch-action: pan-y`, so a gesture that starts straight up or down also scrolls the page
     (the only way past a full-screen field); one that starts sideways or on a slant is left
     to the field alone. The listeners are passive and only follow the finger. */
  let touchActive = false,
    touchStartX = 0,
    touchStartY = 0,
    touchX = 0,
    touchY = 0,
    touchTime = 0,
    velocityX = 0,
    velocityY = 0;
  const onTouchStart = (event: TouchEvent): void => {
    const point = event.touches[0];
    touchActive = interactive && event.touches.length === 1 && Boolean(point);
    if (!touchActive || !point) return;
    gsap.killTweensOf(glide);
    touchStartX = touchX = point.clientX;
    touchStartY = touchY = point.clientY;
    touchTime = event.timeStamp;
    velocityX = velocityY = 0;
  };
  const onTouchMove = (event: TouchEvent): void => {
    const point = event.touches[0];
    if (!touchActive || !point) return;
    if (event.touches.length > 1) {
      // A second finger is a pinch or a scroll, not a drag.
      touchActive = false;
      swiping = false;
      kick();
      return;
    }
    if (!swiping) {
      if (Math.hypot(point.clientX - touchStartX, point.clientY - touchStartY) < 3) return;
      swiping = true;
      field.classList.add('has-dragged');
    }
    const dx = point.clientX - touchX,
      dy = point.clientY - touchY;
    const elapsed = Math.max(1, event.timeStamp - touchTime);
    velocityX += ((dx / elapsed) * 1000 - velocityX) * 0.6;
    velocityY += ((dy / elapsed) * 1000 - velocityY) * 0.6;
    touchX = point.clientX;
    touchY = point.clientY;
    touchTime = event.timeStamp;
    targetX += dx * dragRate;
    targetY += dy * dragRate;
    kick();
  };
  const onTouchEnd = (event: TouchEvent): void => {
    if (!touchActive || event.touches.length) return;
    touchActive = false;
    if (!swiping) return;
    swiping = false;
    // A finger that stopped before lifting leaves nothing to throw.
    const fresh = event.timeStamp - touchTime <= 90;
    const throwX = fresh ? velocityX : 0,
      throwY = fresh ? velocityY : 0;
    const speed = Math.hypot(throwX, throwY);
    if (speed > 1) {
      // power2.out starts at the finger's speed and covers half of speed x duration.
      const duration = gsap.utils.clamp(0.3, 1.1, speed / resistance);
      glide.x = targetX;
      glide.y = targetY;
      gsap.to(glide, {
        x: targetX + throwX * duration * 0.5 * dragRate,
        y: targetY + throwY * duration * 0.5 * dragRate,
        duration,
        ease: 'power2.out',
        onUpdate: () => {
          targetX = glide.x;
          targetY = glide.y;
          kick();
        },
      });
    }
    kick();
  };
  if (touch) {
    field.addEventListener('touchstart', onTouchStart, { passive: true });
    field.addEventListener('touchmove', onTouchMove, { passive: true });
    field.addEventListener('touchend', onTouchEnd, { passive: true });
    field.addEventListener('touchcancel', onTouchEnd, { passive: true });
  }
  const onVisibility = (): void => {
    if (document.hidden) stop();
    else kick();
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible) kick();
    else stop();
  });
  observer.observe(field);
  const resize = new ResizeObserver(() => {
    measure();
    kick();
  });
  resize.observe(field);
  const loader = new TextureLoader();
  // A missing texture must not leave the whole field empty or cause a late layout swap.
  const textureDeadline = window.setTimeout(onContextLost, 2500);
  void Promise.all(images.map((image) => loader.loadAsync(image.currentSrc || image.src)))
    .then((textures) => {
      if (disposed || failed) {
        textures.forEach((texture) => texture.dispose());
        return;
      }
      window.clearTimeout(textureDeadline);
      // Two planes per photograph: the phone layout shows both, the desktop grid the first.
      const materials = textures.map((texture) => {
        texture.colorSpace = SRGBColorSpace;
        return new MeshBasicMaterial({ map: texture, side: DoubleSide });
      });
      [...materials, ...materials].forEach((material) => {
        const plane = new Mesh(new PlaneGeometry(), material);
        planes.push(plane);
        scene.add(plane);
      });
      measure();
      render(performance.now());
      field.classList.add('has-webgl');
      const entrance = gsap
        .timeline({
          paused: true,
          onStart: () => {
            field.dataset['fieldState'] = 'entering';
          },
          onComplete: () => {
            field.dataset['fieldState'] = 'ready';
            field.dataset['cursor'] = 'Drag Me';
            interactive = true;
            drag?.enable();
          },
        })
        .to(canvas, { opacity: 1, ...entranceTiming() }, 0)
        .to(intro, { progress: 1, ...entranceTiming(), onUpdate: kick }, 0);
      if (copy && !copyQueued) {
        copyQueued = true;
        window.clearTimeout(copyDeadline);
        entrance.to(copy, copyEntrance, 0);
      }
      if (hint && touch) {
        entrance.fromTo(hint, { y: 8 }, { y: 0, opacity: 1, ...entranceTiming(0.06), clearProps: 'opacity,transform' }, 0);
      }
      entranceCleanup = playOnStage(field, entrance);
    })
    .catch(() => {
      window.clearTimeout(textureDeadline);
      onContextLost();
    });
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    disposed = true;
    window.clearTimeout(textureDeadline);
    entranceCleanup?.();
    fallbackCleanup?.();
    stop();
    observer.disconnect();
    resize.disconnect();
    drag?.tween?.kill();
    drag?.kill();
    gsap.killTweensOf(glide);
    field.removeEventListener('touchstart', onTouchStart);
    field.removeEventListener('touchmove', onTouchMove);
    field.removeEventListener('touchend', onTouchEnd);
    field.removeEventListener('touchcancel', onTouchEnd);
    field.classList.remove('has-dragged');
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    planes.forEach((plane) => plane.geometry.dispose());
    new Set(planes.map((plane) => plane.material)).forEach((material) => {
      material.map?.dispose();
      material.dispose();
    });
    renderer.dispose();
    canvas.remove();
    field.classList.remove('has-webgl');
    resetTitle();
  };
}
