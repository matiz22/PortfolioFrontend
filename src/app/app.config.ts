import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideAppInitializer, inject } from '@angular/core';
import { provideRouter, RouteReuseStrategy, withInMemoryScrolling, withViewTransitions, Router } from '@angular/router';

import { RUNTIME_CONFIG } from './core/config/runtime-config';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay, withI18nSupport } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { localeInterceptor } from './core/interceptors/locale.interceptor';
import { CustomRouteReuseStrategy } from './route.reuse.strategy';
import { TitleStrategy } from '@angular/router';
import { AppTitleStrategy } from './core/strategies/title.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => { inject(RUNTIME_CONFIG); }),
    provideRouter(
      routes,
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition }) => {
          const router = inject(Router);
          const targetUrl = router.currentNavigation()!.finalUrl!;
          // Skip transition if only fragment or query params change
          const config = {
            paths: 'exact',
            matrixParams: 'exact',
            fragment: 'ignored',
            queryParams: 'ignored',
          } as const;

          if (router.isActive(targetUrl, config)) {
            transition.skipTransition();
          }
        }
      }),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    { provide: RouteReuseStrategy, useClass: CustomRouteReuseStrategy },
    provideClientHydration(withI18nSupport(), withEventReplay()),
    provideHttpClient(withInterceptors([localeInterceptor])),
    { provide: TitleStrategy, useClass: AppTitleStrategy },
  ]
};
