import { afterNextRender, Component, DestroyRef, ElementRef, inject, ChangeDetectionStrategy } from '@angular/core';
import { DOCUMENT, NgTemplateOutlet, ViewportScroller } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, Scroll } from '@angular/router';
import { Footer } from "../../shared/footer/footer";
import { HeroSection } from "../hero/hero-section/hero-section";
import { AboutMeSection } from "../about-me/about-me-section/about-me-section";
import { Header } from "../../shared/header/header";
import { ContactSection } from "../../shared/contact/contact-section/contact-section";
import { EducationSection } from "../education/education-section/education-section";
import { CertificationsSection } from "../certifications/certifications-section/certifications-section";
import { RealizationsHomeSection } from "../realizations/realizations-home-section/realizations-home-section";
import { ProjectsHomeSection } from "../projects/projects-home-section/projects-home-section";
import { JobTimelineSection } from "../jobs/job-timeline-section/job-timeline-section";
import { SectionNext } from '../../shared/section-next/section-next';
import { GrainGradient } from '../../shared/grain-gradient/grain-gradient';
import { GRAIN_CHAPTER_ACCENTS } from '../../shared/grain-gradient/grain-gradient-palette';
import { HomeMotionLifecycle } from '../../shared/animations/home-motion-lifecycle';
import { afterNextRenderMotion } from '../../shared/animations/lazy-motion';
import { MOTION_ALLOWED_QUERY } from '../../shared/animations/motion-media';
import { HomeCopyRegistry } from '../../shared/animations/home-copy-registry';
import { RouteAttachment } from '../../core/models/route-attachment';
import { StatusAnnouncer } from '../../shared/status-announcer/status-announcer';
import { ChapterLoading, ChapterLoadingRegistry } from './chapter-loading';
import { animateChapterScroll } from './chapter-scroll';

const ABOUT_SERVICE_FRAGMENTS = new Set(['about-web', 'about-apps', 'about-ai']);

@Component({
  selector: 'app-home-page',
  imports: [NgTemplateOutlet, Footer, HeroSection, AboutMeSection, Header, ContactSection, EducationSection, CertificationsSection, RealizationsHomeSection, ProjectsHomeSection, JobTimelineSection, SectionNext, GrainGradient, StatusAnnouncer, ChapterLoading],
  providers: [HomeMotionLifecycle, HomeCopyRegistry, ChapterLoadingRegistry],
  templateUrl: './home-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home-page.scss',
})
export class HomePage implements RouteAttachment {
  private readonly motionLifecycle = inject(HomeMotionLifecycle);
  private readonly copyRegistry = inject(HomeCopyRegistry);
  protected readonly chapterAccents = GRAIN_CHAPTER_ACCENTS;
  protected readonly chapterLoading = inject(ChapterLoadingRegistry).chapters;
  protected readonly sectionLoadingMessage = $localize`:@@home.section.loading:Loading section…`;
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewportScroller = inject(ViewportScroller);
  private cancelChapterScroll?: () => void;

  constructor() {
    afterNextRender(() => this.scrollToInitialFragment(this.host.nativeElement));
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart || event instanceof Scroll) {
        this.stopChapterScroll();
      }
      if (!(event instanceof Scroll) || !event.anchor || event.position ||
          event.scrollBehavior === 'manual') {
        return;
      }
      const view = this.document.defaultView;
      const root = this.host.nativeElement;
      const target = this.document.getElementById(event.anchor);
      if (view && root.isConnected && target?.hasAttribute('data-grain-chapter') && root.contains(target)) {
        const motion = view.matchMedia(MOTION_ALLOWED_QUERY);
        if (motion.matches) {
          this.cancelChapterScroll = animateChapterScroll(view, target, motion);
        } else {
          this.viewportScroller.scrollToAnchor(event.anchor, { behavior: 'instant' });
        }
      }
    });
    inject(DestroyRef).onDestroy(() => this.stopChapterScroll());
    afterNextRenderMotion(async () => {
      const [{ animateHomeText }] = await Promise.all([
        import('./home-text-motion'), this.document.fonts.ready,
      ]);
      return (root) => animateHomeText(root, this.copyRegistry);
      // Defer the download until the page has loaded so it never competes
      // with the hero's LCP resources during the initial load.
    }, 'Home text animation could not be loaded.', MOTION_ALLOWED_QUERY, true);
  }

  onRouteAttach(): void {
    this.motionLifecycle.attach();
  }

  onRouteDetach(): void {
    this.stopChapterScroll();
    this.motionLifecycle.detach();
  }

  private stopChapterScroll(): void {
    this.cancelChapterScroll?.();
    this.cancelChapterScroll = undefined;
  }

  protected reloadPage(): void {
    this.document.defaultView?.location.reload();
  }

  private scrollToInitialFragment(root: HTMLElement): void {
    const fragment = this.document.defaultView?.location.hash.slice(1);
    if (!fragment) {
      return;
    }

    let id: string;
    try {
      id = decodeURIComponent(fragment);
    } catch {
      return;
    }
    // On client navigation the service rows don't exist until About renders
    // in the viewport. Its own fragment handler then selects the exact preview.
    const target = this.document.getElementById(id) ??
      (ABOUT_SERVICE_FRAGMENTS.has(id) ? root.querySelector('#about') : null);
    if (target && root.contains(target)) {
      // The first ScrollTrigger refresh can interrupt a smooth scroll already
      // in flight. Land on initial deep links before loading the motion code.
      this.viewportScroller.scrollToAnchor(target.id, { behavior: 'instant' });
    }
  }

}
