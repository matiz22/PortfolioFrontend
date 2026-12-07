import {ApplicationConfig, mergeApplicationConfig} from '@angular/core';
import {provideServerRendering, withRoutes} from '@angular/ssr';
import { HTTP_TRANSFER_CACHE_ORIGIN_MAP, provideHttpClient, withInterceptors } from '@angular/common/http';
import { localeInterceptor } from './core/interceptors/locale.interceptor';
import { apiInternalInterceptor } from './core/interceptors/api-internal.interceptor.server';
import { RUNTIME_CONFIG } from './core/config/runtime-config';
import { serverPublicRuntimeConfig, transferCacheOriginMap } from './core/config/runtime-config.server';
import {appConfig} from './app.config';
import {serverRoutes} from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: RUNTIME_CONFIG, useFactory: serverPublicRuntimeConfig },
    { provide: HTTP_TRANSFER_CACHE_ORIGIN_MAP, useFactory: transferCacheOriginMap },
    provideHttpClient(withInterceptors([localeInterceptor, apiInternalInterceptor])),
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
