import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {DetailCategory} from '../detail-navigation';
import {DetailMore} from './detail-more';

describe('DetailMore', () => {
  async function setup(category: DetailCategory = 'projects') {
    await TestBed.configureTestingModule({
      imports: [DetailMore],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(DetailMore);
    fixture.componentRef.setInput('category', category);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  const categories: [DetailCategory, string, string][] = [
    ['projects', '/projects', 'Projects'],
    ['work', '/realizations', 'Client work'],
    ['experience', '/jobs', 'Experience'],
    ['education', '/education', 'Education'],
    ['certifications', '/certifications', 'Certificates'],
  ];

  for (const [category, archive, label] of categories) {
    it(`shows only See more and links to the ${category} archive without fetching summaries`, async () => {
      // No HTTP or collection providers are needed for this static navigation.
      const { root } = await setup(category);
      const links = root.querySelectorAll('a');
      expect(links.length).toBe(1);
      expect(links[0].textContent?.trim()).toBe('See more');
      expect(links[0].getAttribute('href')).toBe(archive);
      expect(links[0].getAttribute('aria-label')).toBe(`See more: ${label}`);
      expect(root.textContent?.trim()).toBe('See more');
    });
  }

  it('updates the destination if the category changes', async () => {
    const { fixture, root } = await setup();
    fixture.componentRef.setInput('category', 'education');
    fixture.detectChanges();
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/education');
    expect(root.querySelector('a')?.textContent?.trim()).toBe('See more');
  });

  it('names the navigation landmark and hides its decorative arrow', async () => {
    const { root } = await setup();
    expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('More in this collection');
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
