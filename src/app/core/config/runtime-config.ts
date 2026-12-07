import { inject, InjectionToken, isDevMode, makeStateKey, TransferState } from '@angular/core';
import {
  LOCAL_API_URL, LOCAL_FRONTEND_URL, PublicRuntimeConfig, publicRuntimeConfig,
} from './runtime-config.model';

export const RUNTIME_CONFIG_STATE = makeStateKey<PublicRuntimeConfig>('public-runtime-config');

/** SSR overrides this factory. The browser reads the same snapshot synchronously. */
export const RUNTIME_CONFIG = new InjectionToken<PublicRuntimeConfig>('Public runtime config', {
  providedIn: 'root',
  factory: () => {
    const state = inject(TransferState);
    if (state.hasKey(RUNTIME_CONFIG_STATE)) {
      return publicRuntimeConfig(state.get(RUNTIME_CONFIG_STATE, null));
    }
    // Local ng serve/isolated unit tests may bootstrap without an SSR document.
    if (isDevMode()) {
      return publicRuntimeConfig({ apiUrl: LOCAL_API_URL, frontendUrl: LOCAL_FRONTEND_URL });
    }
    throw new Error('Public runtime configuration is missing from the SSR document.');
  },
});
