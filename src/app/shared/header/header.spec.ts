import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';

import {Header} from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([])],
    })
      .compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('names the mobile menu toggle and hides its decorative icon', () => {
    const toggle: HTMLElement = fixture.nativeElement.querySelector('summary');
    expect(toggle.getAttribute('aria-label')).toBe('Navigation menu');
    expect(toggle.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  function menuHrefs(selector: string): (string | null)[] {
    const root: HTMLElement = fixture.nativeElement;
    const menu = root.querySelector(`nav ${selector}`);
    return Array.from(menu!.querySelectorAll(':scope > li > a'), (link) => link.getAttribute('href'));
  }

  it('keeps full-page links when used outside the homepage', () => {
    const routes = ['/projects', '/realizations', '/education', '/certifications', '/jobs'];
    expect(menuHrefs('.lg\\:flex ul')).toEqual(routes);
    expect(menuHrefs('details > ul')).toEqual(routes);
  });

  it('uses native anchors in chapter order and closes the mobile menu on activation', () => {
    fixture.componentRef.setInput('homeSections', true);
    fixture.detectChanges();

    const sections = ['#work', '#projects', '#certifications', '#experience', '#education'];
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('nav a')?.getAttribute('href')).toBe('#home');
    expect(menuHrefs('.lg\\:flex ul')).toEqual(sections);
    expect(menuHrefs('details > ul')).toEqual(sections);

    const menu = root.querySelector('details')!;
    const link = menu.querySelector('a')!;
    menu.open = true;
    // Suppress the real URL change in the test runner.
    link.addEventListener('click', event => event.preventDefault(), { once: true });
    link.click();
    expect(menu.open).toBeFalse();
  });

  it('uses a compact detail header with an explicit archive fallback and active category', () => {
    fixture.componentRef.setInput('detailCategory', 'projects');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('nav.detail-header')).toBeTruthy();
    const back = root.querySelector<HTMLAnchorElement>('.detail-return')!;
    expect(back.getAttribute('href')).toBe('/projects');
    expect(back.textContent?.trim()).toBe('All projects');
    expect(root.querySelector('.header-brand')?.getAttribute('href')).toBe('/');
    expect(root.querySelector('details a[aria-current="true"]')?.getAttribute('href')).toBe('/projects');
    expect(menuHrefs('details > ul').length).toBe(5);
    expect(root.querySelector('app-languages-switcher[mode="inline"]')).toBeTruthy();
  });

  it('closes the menu with Escape and returns keyboard focus to its toggle', () => {
    const menu: HTMLDetailsElement = fixture.nativeElement.querySelector('details');
    menu.open = true;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu.open).toBeFalse();
    expect(document.activeElement).toBe(menu.querySelector('summary'));
  });
});
