import {Location} from '@angular/common';
import {TestBed} from '@angular/core/testing';
import {Event, NavigationCancel, NavigationEnd, NavigationStart, Router, Scroll} from '@angular/router';
import {Subject} from 'rxjs';
import {DetailNavigation} from './detail-navigation';

describe('DetailNavigation', () => {
  let events: Subject<Event>;
  let service: DetailNavigation;
  let location: jasmine.SpyObj<Location>;
  let router: {
    events: Subject<Event>;
    url: string;
    navigated: boolean;
    currentNavigation: () => { extras: { replaceUrl?: boolean } };
    navigateByUrl: jasmine.Spy;
  };
  let state: Record<string, unknown>;
  let sequence: number;
  let replaceUrl: boolean;

  beforeEach(() => {
    events = new Subject<Event>();
    state = {};
    sequence = 0;
    replaceUrl = false;
    router = {
      events, url: '/', navigated: false,
      currentNavigation: () => ({ extras: { replaceUrl } }),
      navigateByUrl: jasmine.createSpy('navigateByUrl'),
    };
    location = jasmine.createSpyObj('Location', ['getState', 'replaceState', 'prepareExternalUrl', 'historyGo']);
    location.getState.and.callFake(() => state);
    location.prepareExternalUrl.and.callFake((url) => `/en${url}`);
    location.replaceState.and.callFake((_url, _query, value) => { state = value; });
    TestBed.configureTestingModule({ providers: [
      { provide: Router, useValue: router },
      { provide: Location, useValue: location },
    ] });
    service = TestBed.inject(DetailNavigation);
  });

  function navigate(url: string, restoredState?: Record<string, unknown>) {
    const id = ++sequence;
    events.next(new NavigationStart(id, url, restoredState ? 'popstate' : 'imperative',
      restoredState ? { navigationId: 1, ...restoredState } : null));
    router.url = url;
    router.navigated = true;
    events.next(new NavigationEnd(id, url, url));
  }

  it('does not invent a home origin for direct entry and respects the localized base href', () => {
    navigate('/project/first');
    expect(service.destination('projects')).toEqual({ url: '/projects', label: 'All projects', returning: false });
    expect(service.href('projects')).toBe('/en/projects');
    service.returnToOrigin(new MouseEvent('click', { cancelable: true }), 'projects');
    expect(location.historyGo).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/projects');
  });

  it('returns to the original homepage entry after browsing multiple details', () => {
    navigate('/#projects');
    navigate('/project/first');
    expect(service.destination('projects')).toEqual({ url: '/#projects', label: 'Portfolio', returning: true });
    navigate('/project/second');
    navigate('/project/third');
    expect(service.origin()).toEqual({ url: '/#projects', depth: 3 });
    const event = new MouseEvent('click', { cancelable: true });
    service.returnToOrigin(event, 'projects');
    expect(event.defaultPrevented).toBeTrue();
    expect(location.historyGo).toHaveBeenCalledWith(-3);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('preserves listing query parameters and uses real history for scroll restoration', () => {
    navigate('/projects?page=2');
    navigate('/project/first');
    expect(service.destination('projects')).toEqual({
      url: '/projects?page=2', label: 'Projects', returning: true,
    });
    service.returnToOrigin(new MouseEvent('click'), 'projects');
    expect(location.historyGo).toHaveBeenCalledWith(-1);
    expect(state['portfolioDetailOrigin']).toEqual({ url: '/projects?page=2', depth: 1 });
  });

  it('restores the appropriate depth on browser Back/Forward', () => {
    navigate('/');
    navigate('/project/first');
    const firstState = { ...state };
    navigate('/project/second');
    const secondState = { ...state };
    navigate('/project/first', firstState);
    expect(service.origin()?.depth).toBe(1);
    navigate('/project/second', secondState);
    expect(service.origin()?.depth).toBe(2);
  });

  it('recovers persisted context on a refreshed detail entry', () => {
    state = { navigationId: 9, portfolioDetailOrigin: { url: '/jobs?page=2', depth: 2 } };
    navigate('/job/engineer');
    expect(service.destination('experience')).toEqual({
      url: '/jobs?page=2', label: 'Experience', returning: true,
    });
    expect(state['navigationId']).toBe(9);
  });

  it('does not count replacement detail navigations as additional history entries', () => {
    navigate('/');
    navigate('/project/first');
    replaceUrl = true;
    navigate('/project/second');
    expect(service.origin()?.depth).toBe(1);
  });

  it('counts native fragment entries even though Angular internally replaces their state', () => {
    navigate('/');
    navigate('/project/first');
    replaceUrl = true;
    events.next(new NavigationStart(3, '/project/first#screenshots', 'popstate', null));
    router.url = '/project/first#screenshots';
    events.next(new NavigationEnd(3, router.url, router.url));
    expect(service.origin()?.depth).toBe(2);
    service.returnToOrigin(new MouseEvent('click'), 'projects');
    expect(location.historyGo).toHaveBeenCalledWith(-2);
  });

  it('focuses the new detail heading after router scrolling without moving the viewport', () => {
    const main = document.createElement('main');
    const title = document.createElement('h1');
    title.className = 'case-title';
    main.appendChild(title);
    document.body.appendChild(main);
    try {
      const focus = spyOn(title, 'focus');
      navigate('/');
      navigate('/project/first');
      events.next(new Scroll(new NavigationEnd(2, router.url, router.url), null, null));
      expect(title.getAttribute('tabindex')).toBe('-1');
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      main.remove();
    }
  });

  it('does not retain an origin removed by a replacement navigation', () => {
    navigate('/');
    replaceUrl = true;
    navigate('/project/first');
    expect(service.origin()).toBeNull();
  });

  it('does not change the active origin for a canceled navigation', () => {
    navigate('/');
    navigate('/project/first');
    events.next(new NavigationStart(3, '/project/second'));
    events.next(new NavigationCancel(3, '/project/second', 'Guard rejected navigation'));
    expect(service.origin()?.depth).toBe(1);
  });

  it('discards external, malformed, and unrelated archive origins', () => {
    for (const origin of [
      { url: 'https://example.com', depth: 1 },
      { url: '//example.com', depth: 1 },
      { url: '/projects', depth: -1 },
      { url: '/projects', depth: 1.5 },
      { url: '/jobs', depth: 1 },
    ]) {
      navigate('/project/first', { portfolioDetailOrigin: origin });
      expect(service.origin()).toBeNull();
    }
  });

  it('does not carry a project return context into another category', () => {
    navigate('/projects');
    navigate('/project/first');
    navigate('/job/engineer');
    expect(service.origin()).toBeNull();
  });

  it('leaves modifier clicks to the browser', () => {
    navigate('/');
    navigate('/project/first');
    for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      const event = new MouseEvent('click', { ...options, cancelable: true });
      service.returnToOrigin(event, 'projects');
      expect(event.defaultPrevented).toBeFalse();
    }
    expect(location.historyGo).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
