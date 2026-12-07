export interface PublicRuntimeConfig {
  readonly apiUrl: string;
  readonly frontendUrl: string;
}

export interface ServerRuntimeConfig {
  readonly publicApiUrl: string;
  readonly internalApiUrl: string;
}

export const LOCAL_API_URL = 'http://127.0.0.1:8000';
export const LOCAL_FRONTEND_URL = 'http://localhost:4200';

/** Origins only: endpoint paths (/api/v1 and /storage) belong to the application. */
export function validateOrigin(value: unknown, name: string): string {
  const invalid = () => new Error(`${name} must be an absolute HTTP(S) origin without credentials, path, query or fragment.`);
  if (typeof value !== 'string' || !value || value.trim() !== value) throw invalid();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  if (!/^https?:\/\/[^/?#\\\s@]+\/?$/i.test(value) || !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      /[\\\s?#]/.test(value)) {
    throw invalid();
  }
  return url.origin;
}

/** Explicit allowlist: never spread process.env or a server configuration into HTML. */
export function publicRuntimeConfig(value: unknown): PublicRuntimeConfig {
  if (!value || typeof value !== 'object') throw new Error('Public runtime configuration is missing.');
  const config = value as Record<string, unknown>;
  return Object.freeze({
    apiUrl: validateOrigin(config['apiUrl'], 'API_URL'),
    frontendUrl: validateOrigin(config['frontendUrl'], 'frontendUrl'),
  });
}

export function readServerRuntimeConfig(
  env: Readonly<Record<string, string | undefined>>,
  allowLocal = false,
): ServerRuntimeConfig {
  const publicApiUrl = validateOrigin(env['API_URL'] ?? (allowLocal ? LOCAL_API_URL : undefined), 'API_URL');
  return Object.freeze({
    publicApiUrl,
    internalApiUrl: validateOrigin(env['API_INTERNAL_URL'] ?? publicApiUrl, 'API_INTERNAL_URL'),
  });
}
