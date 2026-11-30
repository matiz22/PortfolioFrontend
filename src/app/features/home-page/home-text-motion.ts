import {gsap} from 'gsap';
import {MOTION_ALLOWED_QUERY} from '../../shared/animations/motion-media';
import type {HomeCopyConfig, HomeCopyRegistration, HomeCopyRegistry} from '../../shared/animations/home-copy-registry';

const ENTER_RATIO = 0.48;
const EXIT_RATIO = 0.28;
const NAV_CLEARANCE = 72;
const COMPACT_COPY_QUERY = '(max-width: 47.999rem)';
const OPEN_WIPE = 'inset(-0.16em -0.16em -0.16em -0.16em)';
const VERTICAL_WIPE = 'inset(100% -0.16em -0.16em -0.16em)';
const SIDE_WIPE = 'inset(-0.16em 100% -0.16em -0.16em)';

class CopyReveal {
  inView?: boolean;
  anchored = false;
  readonly focusScope: HTMLElement;
  private readonly details: HTMLElement[];
  private shown = true;
  private animation?: gsap.core.Timeline;
  private transition?: gsap.Context;
  private concealed?: gsap.Context;

  constructor(
    readonly group: HTMLElement,
    readonly heading: HTMLElement,
    readonly config: HomeCopyConfig,
    private readonly compactCopy: MediaQueryList,
  ) {
    this.details = config.details ? Array.from(group.querySelectorAll(config.details)) : [];
    this.focusScope = (config.focusScope && group.closest<HTMLElement>(config.focusScope)) || group;
  }

  show(shown: boolean, immediately = false): void {
    if (immediately) {
      this.settle(shown);
    } else if (this.shown !== shown) {
      if (!shown && this.animation?.progress() === 0) {
        this.settle(false);
        return;
      }
      if (!this.animation) {
        this.concealed?.revert();
        this.concealed = undefined;
        this.createTransition();
        this.animation!.progress(shown ? 0 : 1, true);
      }
      this.shown = shown;
      if (shown) {
        this.animation!.timeScale(1).play();
      } else {
        this.animation!.timeScale(1.9).reverse();
      }
    }
  }

  replayEntrance(): void {
    if (!this.animation) {
      this.shown = false;
    }
    this.show(true);
  }

  dispose(): void {
    this.transition?.revert();
    this.concealed?.revert();
    this.animation = this.transition = this.concealed = undefined;
  }

  private settle(shown: boolean): void {
    this.dispose();
    this.shown = shown;
    if (!shown) {
      // Opacity doesn't remove headings or link labels from the accessibility tree.
      this.concealed = gsap.context(() => gsap.set([this.heading, ...this.details], { opacity: 0 }));
    }
  }

  private createTransition(): void {
    const { duration = 0.42, stagger = 0.09 } = this.config;
    const title = this.heading;
    const compact = this.compactCopy.matches;
    const effect = compact ? undefined : this.config.effect;
    this.transition = gsap.context(() => {
      const timeline = this.animation = gsap.timeline({
        paused: true,
        defaults: { ease: 'power3.out' },
        onComplete: () => this.settle(true),
        onReverseComplete: () => this.settle(false),
      });
      const hidden = { opacity: 0, y: 6 };
      const visible = { opacity: 1, y: 0, duration: compact ? Math.min(duration, 0.24) : duration };
      let detailsStart = visible.duration * 0.45;
      if (effect === 'wipe' || effect === 'mask') {
        timeline.fromTo(title, { ...hidden, y: effect === 'wipe' ? 0 : 6, clipPath: effect === 'wipe' ? SIDE_WIPE : VERTICAL_WIPE },
          { ...visible, clipPath: OPEN_WIPE }, 0);
      } else if (effect === 'lines') {
        // Read native line boxes: no replacement spans or duplicated text during hydration,
        // and the beats follow the rendered wrapping in either language.
        const style = getComputedStyle(title);
        const height = title.offsetHeight;
        const lineHeight = parseFloat(style.lineHeight);
        const lines = Math.max(1, Math.round(height / (lineHeight || height || 1)));
        // Keep the moving edge in % even at the end, so GSAP doesn't rebase
        // the clip from the heading's height to its parent's at the next beat.
        const bleed = 0.16 * parseFloat(style.fontSize) / Math.max(1, height) * 100;
        const inset = (bottom: number) => `inset(-0.16em -0.16em ${bottom}% -0.16em)`;
        const beat = duration / Math.sqrt(lines);
        for (let line = 0; line < lines; line++) {
          const position = line * (beat + stagger);
          const end = line === lines - 1 ? -bleed : 100 * (lines - line - 1) / lines;
          if (line === 0) {
            timeline.fromTo(title, { ...hidden, clipPath: inset(100) }, {
              ...visible, duration: beat, clipPath: inset(end),
            }, position);
          } else {
            timeline.to(title, { clipPath: inset(end), duration: beat }, position);
          }
        }
        detailsStart = Math.max(0, timeline.duration() - 0.16);
      } else if (effect === 'seal') {
        timeline.fromTo(title, {
          opacity: 0, scale: 1.045, transformOrigin: 'left center',
        }, { opacity: 1, scale: 1, duration }, 0);
      } else {
        timeline.fromTo(title, hidden, visible, 0);
      }
      if (this.details.length) {
        timeline.fromTo(this.details, { opacity: 0, y: 5 }, {
          opacity: 1, y: 0, duration: compact ? 0.22 : 0.3, stagger: 0.045,
        }, detailsStart);
      }
    });
  }
}

export function animateHomeText(root: HTMLElement, registry: HomeCopyRegistry): gsap.MatchMedia {
  const motion = gsap.matchMedia();
  const view = root.ownerDocument.defaultView;
  if (!view?.IntersectionObserver) {
    return motion;
  }

  const compactCopy = view.matchMedia(COMPACT_COPY_QUERY);
  motion.add(MOTION_ALLOWED_QUERY, () => {
    const reveals = new Map<HTMLElement, CopyReveal>();
    const doc = root.ownerDocument;
    let disposed = false;
    const anchor = () => {
      const fragment = view.location.hash.slice(1);
      if (!fragment) return null;
      try {
        return doc.getElementById(decodeURIComponent(fragment));
      } catch {
        return null;
      }
    };
    // The browser can focus a fragment destination itself. That's navigation,
    // not keyboard focus entering one of the interactive controls.
    const focused = (reveal: CopyReveal) =>
      reveal.focusScope.contains(doc.activeElement) && doc.activeElement !== anchor();
    const playAnchored = (reveal: CopyReveal) => {
      reveal.anchored = false;
      if (focused(reveal)) {
        reveal.show(true, true);
      } else {
        reveal.replayEntrance();
      }
    };
    const requestAnchorEntrance = (reveal: CopyReveal, target: HTMLElement | null) => {
      // A chapter link introduces the section, not every card inside it.
      reveal.anchored = !!target &&
        (target.contains(reveal.group) || reveal.group.contains(target)) &&
        (!target.hasAttribute('data-grain-chapter') || reveal.heading.tagName === 'H2');
      if (reveal.anchored && reveal.inView) {
        playAnchored(reveal);
      }
    };

    // Watch the copy group rather than the heading: the entrance wipes the
    // heading from inset(100%), which engines report as zero intersection even
    // while the text is on screen. Watching the heading made every animated
    // entrance reverse itself in a loop and could leave copy invisible. The
    // group is never styled by the transition, so its readings stay
    // trustworthy, and it still follows sticky intros and the clipped
    // horizontal track natively.
    const observer = new view.IntersectionObserver((entries) => {
      if (disposed) {
        return;
      }
      for (const entry of entries) {
        const reveal = reveals.get(entry.target as HTMLElement);
        if (!reveal) {
          continue;
        }
        const wasInView = reveal.inView;
        const ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
        const keepAtEnd = reveal.config.keepAtPageEnd &&
          entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0) &&
          (doc.scrollingElement?.scrollHeight ?? 0) - view.scrollY - view.innerHeight <= NAV_CLEARANCE;
        const inView = keepAtEnd === true || ratio >= (wasInView === false ? ENTER_RATIO : EXIT_RATIO);
        reveal.inView = inView;
        const retain = focused(reveal);
        if (inView) {
          if (reveal.anchored) {
            playAnchored(reveal);
          } else if (!wasInView) {
            reveal.show(true, wasInView === undefined || retain);
          }
        } else if (wasInView !== false && !retain) {
          reveal.show(false, wasInView === undefined);
        }
      }
    }, { rootMargin: `-${NAV_CLEARANCE}px 0px 0px`, threshold: [0, EXIT_RATIO, ENTER_RATIO] });

    const remove = ({ element: group }: HomeCopyRegistration) => {
      const reveal = reveals.get(group);
      if (!reveal) return;
      observer.unobserve(group);
      reveal.dispose();
      reveals.delete(group);
    };
    const add = (registration: HomeCopyRegistration) => {
      const { element: group, config } = registration;
      if (!root.contains(group)) return;
      remove(registration);
      const heading = group.querySelector<HTMLElement>(config.heading);
      if (!heading) return;
      const reveal = new CopyReveal(group, heading, config, compactCopy);
      reveals.set(group, reveal);
      requestAnchorEntrance(reveal, anchor());
      observer.observe(group);
    };
    const onAnchor = () => {
      const target = anchor();
      for (const reveal of reveals.values()) {
        requestAnchorEntrance(reveal, target);
      }
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof view.HTMLElement) || target === anchor() ||
        target.hasAttribute('data-grain-chapter')) {
        return;
      }
      for (const reveal of reveals.values()) {
        if (reveal.focusScope.contains(target)) {
          reveal.anchored = false;
          reveal.show(true, true);
        }
      }
    };
    const onBlur = () => view.queueMicrotask(() => {
      if (!disposed) {
        for (const reveal of reveals.values()) {
          if (reveal.inView === false && !reveal.anchored && !focused(reveal)) {
            reveal.show(false);
          }
        }
      }
    });

    const unsubscribe = registry.subscribe({ add, remove });
    root.addEventListener('focusin', onFocus);
    root.addEventListener('focusout', onBlur);
    view.addEventListener('hashchange', onAnchor);

    return () => {
      disposed = true;
      observer.disconnect();
      unsubscribe();
      root.removeEventListener('focusin', onFocus);
      root.removeEventListener('focusout', onBlur);
      view.removeEventListener('hashchange', onAnchor);
      reveals.forEach((reveal) => reveal.dispose());
    };
  }, root);

  return motion;
}
