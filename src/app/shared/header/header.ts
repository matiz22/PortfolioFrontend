import {NgTemplateOutlet} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  signal,
  ViewChild
} from '@angular/core';
import {NavigationEnd, Router, RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {LanguagesSwitcher} from '../languages/languages-switcher/languages-switcher';
import {DetailNavigation} from '../../core/services/detail-navigation';
import {DetailCategory} from '../portfolio/detail-navigation';

const links = {
  projects: { route: '/projects', label: $localize`:@@header.nav.projects:Projects` },
  work: {
    route: '/realizations',
    label: $localize`:@@header.nav.realizations:Realizations`,
    homeLabel: $localize`:@@home.next.work:Client work`,
  },
  education: { route: '/education', label: $localize`:@@header.nav.education:Education` },
  certifications: { route: '/certifications', label: $localize`:@@header.nav.certificates:Certificates` },
  experience: {
    route: '/jobs',
    label: $localize`:@@header.nav.jobs:Jobs`,
    homeLabel: $localize`:@@home.next.experience:Experience`,
  },
};

const archiveOrder = ['projects', 'work', 'education', 'certifications', 'experience'] as const;
const chapterOrder = ['work', 'projects', 'certifications', 'experience', 'education'] as const;

@Component({
  selector: 'app-header',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    LanguagesSwitcher
  ],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative z-[9999] block'
  }
})
export class Header {
  readonly homeSections = input(false);
  readonly detailCategory = input<DetailCategory>();
  protected readonly detailNavigation = inject(DetailNavigation);
  protected readonly returnDestination = computed(() => {
    const category = this.detailCategory();
    return category ? this.detailNavigation.destination(category) : null;
  });
  protected readonly menuOpen = signal(false);
  protected readonly navigation = computed(() => {
    const isHome = this.homeSections();
    return (isHome ? chapterOrder : archiveOrder).map((chapter) => {
      const link = links[chapter];
      return {
        chapter,
        route: link.route,
        label: (isHome || this.detailCategory()) && 'homeLabel' in link ? link.homeLabel : link.label,
      };
    });
  });

  @ViewChild('menuDetails') menuDetails!: ElementRef<HTMLDetailsElement>;

  constructor() {
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) this.closeOnAnyClick();
    });
  }

  @HostListener('document:click')
  closeOnAnyClick() {
    this.menuDetails?.nativeElement.removeAttribute('open');
  }

  @HostListener('document:keydown.escape')
  closeOnEscape() {
    const menu = this.menuDetails?.nativeElement;
    if (!menu?.open) return;
    menu.removeAttribute('open');
    menu.querySelector('summary')?.focus();
  }
}
