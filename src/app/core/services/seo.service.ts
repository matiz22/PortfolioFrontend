import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { environment } from '../../../environments/environment';
import { RUNTIME_CONFIG } from '../config/runtime-config';
import { DOCUMENT } from '@angular/common';

export interface AlternateLanguageLink {
  hreflang: string;
  href: string;
}

export interface SeoData {
  title?: string;
  description?: string;
  robots?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogUrl?: string;
  alternates?: readonly AlternateLanguageLink[];
}

@Injectable({
  providedIn: 'root'
})
export class SeoService {
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly config = inject(RUNTIME_CONFIG);
  private readonly document = inject(DOCUMENT);

  updateAlternateLinks(links: readonly AlternateLanguageLink[] = []): void {
    // The marker also identifies links serialized by SSR. Leave other owners alone.
    this.document.head.querySelectorAll('link[data-app-hreflang]').forEach((link) => link.remove());
    for (const { hreflang, href } of links) {
      const link = this.document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = hreflang;
      link.href = new URL(href, this.config.frontendUrl).href;
      link.setAttribute('data-app-hreflang', '');
      this.document.head.appendChild(link);
    }
  }

  updateMeta(seo: SeoData): void {
    if (seo.title) {
      const fullTitle = `${seo.title}${environment.seoTitleSuffix}`;
      this.titleService.setTitle(fullTitle);
      this.metaService.updateTag({ property: 'og:title', content: fullTitle });
    }

    if (seo.description) {
      this.metaService.updateTag({ name: 'description', content: seo.description });
      this.metaService.updateTag({ property: 'og:description', content: seo.description });
    }

    this.metaService.updateTag({ name: 'robots', content: seo.robots || 'index, follow' });

    if (seo.ogImage) {
      const origin = seo.ogImage.startsWith('/storage/') ? this.config.apiUrl : this.config.frontendUrl;
      this.metaService.updateTag({ property: 'og:image', content: new URL(seo.ogImage, origin).href });
    }

    if (seo.ogUrl) {
      this.metaService.updateTag({ property: 'og:url', content: seo.ogUrl });
    }
    
    this.metaService.updateTag({ property: 'og:type', content: 'website' });
  }
}
