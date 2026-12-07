import {inject, Injectable, signal} from '@angular/core';
import {DOCUMENT, Location} from '@angular/common';
import {NavigationEnd, NavigationStart, Router, Scroll} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {DETAIL_CATEGORIES, DetailCategory, detailCategoryForUrl,} from '../../shared/portfolio/detail-navigation';

interface DetailOrigin {
  url: string;
  /** Number of browser entries between this detail and the original source. */
  depth: number;
}

const STATE_KEY = 'portfolioDetailOrigin';

/**
 * Keep the original browsing context across sibling details. Returning traverses
 * real history, letting Angular restore the cached view, pagination and scroll.
 */
@Injectable({ providedIn: 'root' })
export class DetailNavigation {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  private pending: DetailOrigin | null = null;
  private focusNavigationId: number | null = null;
  readonly origin = signal<DetailOrigin | null>(null);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.pending = this.findOrigin(event);
        this.focusNavigationId = this.router.navigated && event.navigationTrigger === 'imperative' &&
          detailCategoryForUrl(event.url) && event.url.split(/[?#]/)[0] !== this.router.url.split(/[?#]/)[0]
          ? event.id : null;
      } else if (event instanceof NavigationEnd) {
        const category = detailCategoryForUrl(event.urlAfterRedirects);
        const origin = category ? this.validateOrigin(this.pending, category) : null;
        this.origin.set(origin);
        if (category) {
          // Persist on this history entry so refresh and Back/Forward retain context.
          this.location.replaceState(this.router.url, '', {
            ...this.historyState(), [STATE_KEY]: origin,
          });
        }
      } else if (event instanceof Scroll && event.routerEvent.id === this.focusNavigationId) {
        // Router scrolling runs after rendering. Move keyboard/screen-reader
        // focus off the old card without interfering with the restored position.
        const title = this.document.querySelector<HTMLElement>('main .case-title');
        title?.setAttribute('tabindex', '-1');
        title?.focus({ preventScroll: true });
        this.focusNavigationId = null;
      }
    });
  }

  destination(category: DetailCategory): { url: string; label: string; returning: boolean } {
    const origin = this.validateOrigin(this.origin(), category);
    const config = DETAIL_CATEGORIES[category];
    return {
      url: origin?.url ?? config.archive,
      label: origin
        ? (origin.url.split(/[?#]/)[0] === '/' ? $localize`:@@detail.nav.portfolio:Portfolio` : config.label)
        : config.allLabel,
      returning: !!origin,
    };
  }

  href(category: DetailCategory): string {
    return this.location.prepareExternalUrl(this.destination(category).url);
  }

  returnToOrigin(event: MouseEvent, category: DetailCategory): void {
    // Keep ordinary link behavior for new tabs, downloads and modifier clicks.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const origin = this.validateOrigin(this.origin(), category);
    if (origin) {
      this.location.historyGo(-origin.depth);
    } else {
      void this.router.navigateByUrl(DETAIL_CATEGORIES[category].archive);
    }
  }

  private findOrigin(event: NavigationStart): DetailOrigin | null {
    const category = detailCategoryForUrl(event.url);
    if (!category) return null;

    if (event.restoredState || !this.router.navigated) {
      const state = event.restoredState ?? this.historyState();
      return this.validateOrigin(state[STATE_KEY], category);
    }

    const extras = this.router.currentNavigation()?.extras;
    if (extras?.skipLocationChange) return null;
    const currentUrl = this.router.url;
    const currentPath = currentUrl.split(/[?#]/)[0];
    if (currentPath === '/' || currentPath === DETAIL_CATEGORIES[category].archive) {
      return extras?.replaceUrl ? null : { url: currentUrl, depth: 1 };
    }

    if (detailCategoryForUrl(currentUrl) === category) {
      const origin = this.validateOrigin(this.origin(), category);
      if (origin) {
        // Native fragment links also create entries. Angular reports those as
        // popstate with no restored state and internally sets replaceUrl.
        const addsEntry = !extras?.replaceUrl || event.navigationTrigger === 'popstate';
        return { ...origin, depth: origin.depth + (addsEntry ? 1 : 0) };
      }
    }
    return null;
  }

  private validateOrigin(value: unknown, category: DetailCategory): DetailOrigin | null {
    if (!value || typeof value !== 'object' || !('url' in value) || !('depth' in value)) return null;
    const { url, depth } = value;
    if (typeof url !== 'string' || typeof depth !== 'number' ||
        !Number.isSafeInteger(depth) || depth < 1) return null;
    const path = url.split(/[?#]/)[0];
    return path === '/' || path === DETAIL_CATEGORIES[category].archive ? { url, depth } : null;
  }

  private historyState(): Record<string, unknown> {
    const state: unknown = this.location.getState();
    return state && typeof state === 'object' ? state as Record<string, unknown> : {};
  }
}
