const EASE_IN_MS = 160;
const FOLLOW_MS = 95;
const SETTLE_MS = 120;
const MAX_SCROLL_MS = 1600;

/** Animate against the live chapter position as deferred content changes height. */
export function animateChapterScroll(view: Window, target: HTMLElement, motion: MediaQueryList): () => void {
  const scroller = view.document.scrollingElement ?? view.document.documentElement;
  const controller = new AbortController();
  const start = view.performance.now();
  let previous = start;
  let position = view.scrollY;
  let alignedSince: number | undefined;
  let frame: number;

  const cancel = () => {
    view.cancelAnimationFrame(frame);
    controller.abort();
  };

  const draw = (time: number) => {
    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    const destination = Math.max(0, Math.min(maxScroll, view.scrollY + target.getBoundingClientRect().top));
    const elapsed = time - start;
    const aligned = Math.abs(destination - position) <= 1;
    if (!motion.matches || elapsed >= MAX_SCROLL_MS) {
      view.scrollTo({top: destination, behavior: 'instant'});
      cancel();
      return;
    }

    // Ease in, then close a fraction of the remaining distance each frame
    // instead of jumping whenever the destination moves.
    const easeIn = Math.max(0, Math.min(1, elapsed / EASE_IN_MS));
    const fraction = 1 - Math.exp(-Math.max(0, time - previous) * easeIn / FOLLOW_MS);
    position = aligned ? destination : position + (destination - position) * fraction;
    previous = time;
    if (Math.abs(view.scrollY - position) > 0.5) {
      // Drive each frame explicitly so native smooth scrolling and
      // ScrollTrigger refreshes can't interrupt the traversal.
      view.scrollTo({top: position, behavior: 'instant'});
    }

    alignedSince = aligned ? alignedSince ?? time : undefined;
    if (alignedSince !== undefined && time - alignedSince >= SETTLE_MS) {
      cancel();
    } else {
      frame = view.requestAnimationFrame(draw);
    }
  };

  for (const type of ['wheel', 'pointerdown', 'keydown']) {
    view.addEventListener(type, cancel, {signal: controller.signal, passive: true});
  }
  frame = view.requestAnimationFrame(draw);
  return cancel;
}
