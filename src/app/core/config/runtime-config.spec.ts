import { inject, REQUEST, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { publicRuntimeConfig, readServerRuntimeConfig, validateOrigin } from './runtime-config.model';
import { RUNTIME_CONFIG, RUNTIME_CONFIG_STATE } from './runtime-config';
import { SERVER_RUNTIME_CONFIG, serverPublicRuntimeConfig, transferCacheOriginMap } from './runtime-config.server';
import { ContactService } from '../services/contact.service';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

describe('Runtime configuration validation', () => {
  it('requires an explicit public API in a deployment, with local defaults only when allowed', () => {
    expect(() => readServerRuntimeConfig({})).toThrowError(/API_URL/);
    expect(readServerRuntimeConfig({}, true)).toEqual({
      publicApiUrl: 'http://127.0.0.1:8000', internalApiUrl: 'http://127.0.0.1:8000',
    });
    expect(() => readServerRuntimeConfig({ API_URL: '' }, true)).toThrowError(/API_URL/);
  });

  it('normalizes origins and defaults SSR to the public API', () => {
    expect(readServerRuntimeConfig({ API_URL: 'https://admin.malich.dev/' })).toEqual({
      publicApiUrl: 'https://admin.malich.dev', internalApiUrl: 'https://admin.malich.dev',
    });
    expect(readServerRuntimeConfig({
      API_URL: 'https://admin-test.malich.dev', API_INTERNAL_URL: 'http://api:8080/',
    }).internalApiUrl).toBe('http://api:8080');
  });

  for (const value of [undefined, '', '/api', '//api:8080', 'ftp://api', 'javascript:alert(1)',
    'https://user:password@api', 'https://api/api', 'https://api?q=secret', 'https://api#secret',
    ' https://api', 'https://api\\path', 'https://api?', 'https://api/path/..', 'https://@api']) {
    it(`rejects invalid API origin ${String(value)}`, () => {
      expect(() => validateOrigin(value, 'API_URL')).toThrowError(/API_URL/);
    });
  }

  it('validates the optional internal origin and never echoes credentials in validation errors', () => {
    expect(() => readServerRuntimeConfig({
      API_URL: 'https://api', API_INTERNAL_URL: 'http://user:secret@api:8080',
    })).toThrowError(/^API_INTERNAL_URL must be/);
  });

  it('serializes only the public allowlist', () => {
    const config = publicRuntimeConfig({
      apiUrl: 'https://admin-test.malich.dev', frontendUrl: 'https://test.malich.dev',
      API_INTERNAL_URL: 'http://api:8080', SECRET: 'never-public',
    });
    expect(Object.keys(config)).toEqual(['apiUrl', 'frontendUrl']);
    expect(JSON.stringify(config)).not.toContain('never-public');
    expect(JSON.stringify(config)).not.toContain('api:8080');
    expect(() => publicRuntimeConfig(null)).toThrowError(/missing/);
  });
});

describe('SSR runtime configuration', () => {
  function setup(origin: string, internal = 'http://api:8080') {
    TestBed.configureTestingModule({ providers: [
      { provide: REQUEST, useValue: new Request(`${origin}/en/projects`) },
      { provide: SERVER_RUNTIME_CONFIG, useValue: {
        publicApiUrl: 'https://admin-test.malich.dev', internalApiUrl: internal,
      } },
      { provide: RUNTIME_CONFIG, useFactory: serverPublicRuntimeConfig },
    ] });
  }

  it('provides config synchronously and transfers public values only', () => {
    setup('https://test.malich.dev');
    const config = TestBed.inject(RUNTIME_CONFIG);
    expect(config).toEqual({ apiUrl: 'https://admin-test.malich.dev', frontendUrl: 'https://test.malich.dev' });
    const state = TestBed.inject(TransferState);
    expect(state.get(RUNTIME_CONFIG_STATE, null)).toEqual(config);
    expect(state.toJson()).not.toContain('api:8080');
    expect(TestBed.runInInjectionContext(transferCacheOriginMap)).toEqual({
      'http://api:8080': 'https://admin-test.malich.dev',
    });
  });

  it('does not map origins when SSR uses the public API', () => {
    setup('https://test.malich.dev', 'https://admin-test.malich.dev');
    expect(TestBed.runInInjectionContext(transferCacheOriginMap)).toEqual({});
  });
});

describe('Browser runtime configuration', () => {
  it('uses the SSR snapshot for the very first HTTP request, without fetching configuration', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const config = { apiUrl: 'https://admin-test.malich.dev', frontendUrl: 'https://test.malich.dev' };
    TestBed.inject(TransferState).set(RUNTIME_CONFIG_STATE, config);
    const service = TestBed.inject(ContactService);
    service.sendEmail({ name: 'Ada', email: 'ada@example.com', subject: 'Hi', message: 'Hello', company: '' })
      .subscribe();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('https://admin-test.malich.dev/api/v1/send-email').flush({});
    http.verify();
    expect(TestBed.runInInjectionContext(() => inject(RUNTIME_CONFIG))).toEqual(config);
  });
});
