import { inject, InjectionToken, isDevMode, REQUEST, TransferState } from '@angular/core';
import {
  LOCAL_API_URL, LOCAL_FRONTEND_URL, publicRuntimeConfig, readServerRuntimeConfig,
  ServerRuntimeConfig,
} from './runtime-config.model';
import { RUNTIME_CONFIG_STATE } from './runtime-config';

export function loadServerRuntimeConfig(): ServerRuntimeConfig {
  const env = process.env;
  return readServerRuntimeConfig(env, isDevMode() && env['NODE_ENV'] !== 'production');
}

export const SERVER_RUNTIME_CONFIG = new InjectionToken<ServerRuntimeConfig>('Server runtime config', {
  providedIn: 'root',
  factory: () => {
    // Angular also bootstraps to discover routes during build. It must not need deployment env.
    if (!inject(REQUEST)) return { publicApiUrl: LOCAL_API_URL, internalApiUrl: LOCAL_API_URL };
    return loadServerRuntimeConfig();
  },
});

export function serverPublicRuntimeConfig() {
  const server = inject(SERVER_RUNTIME_CONFIG);
  const request = inject(REQUEST);
  const config = publicRuntimeConfig({
    apiUrl: server.publicApiUrl,
    frontendUrl: request ? new URL(request.url).origin : LOCAL_FRONTEND_URL,
  });
  inject(TransferState).set(RUNTIME_CONFIG_STATE, config);
  return config;
}

export function transferCacheOriginMap(): Record<string, string> {
  const config = inject(SERVER_RUNTIME_CONFIG);
  return config.internalApiUrl === config.publicApiUrl
    ? {}
    : { [config.internalApiUrl]: config.publicApiUrl };
}
