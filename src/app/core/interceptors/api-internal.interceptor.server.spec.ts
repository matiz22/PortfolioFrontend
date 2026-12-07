import { HttpClient, HttpErrorResponse, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SERVER_RUNTIME_CONFIG } from '../config/runtime-config.server';
import { apiInternalInterceptor } from './api-internal.interceptor.server';
import { localeInterceptor } from './locale.interceptor';

describe('SSR API interceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const publicUrl = 'https://admin-test.malich.dev/api/v1/projects';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([localeInterceptor, apiInternalInterceptor])),
      provideHttpClientTesting(),
      { provide: LOCALE_ID, useValue: 'pl' },
      { provide: SERVER_RUNTIME_CONFIG, useValue: {
        publicApiUrl: 'https://admin-test.malich.dev', internalApiUrl: 'http://api:8080',
      } },
    ] });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  it('rewrites only the transport origin and preserves params, language, method and body', () => {
    http.post(publicUrl, { title: 'Test' }, { params: { page: 2 } }).subscribe();
    const request = backend.expectOne('http://api:8080/api/v1/projects?page=2');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ title: 'Test' });
    expect(request.request.headers.get('Accept-Language')).toBe('pl');
    request.flush({});
  });

  it('keeps response URLs public', () => {
    let response: HttpResponse<unknown> | undefined;
    http.get(publicUrl, { observe: 'response' }).subscribe(value => response = value);
    backend.expectOne('http://api:8080/api/v1/projects').flush([]);
    expect(response?.url).toBe(publicUrl);
  });

  it('keeps error URLs and generated messages public', () => {
    let response: HttpErrorResponse | undefined;
    http.get(publicUrl).subscribe({ error: error => response = error });
    backend.expectOne('http://api:8080/api/v1/projects').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(response?.url).toBe(publicUrl);
    expect(response?.message).not.toContain('api:8080');
  });

  for (const url of [
    'https://admin-test.malich.dev.evil/api/v1/projects',
    'https://other.example/api/v1/projects',
    'https://admin-test.malich.dev/storage/image.png',
    'https://admin-test.malich.dev/api-other/v1/projects',
    '/markdown/privacy-policy.md',
  ]) {
    it(`leaves non-API URL unchanged: ${url}`, () => {
      http.get(url).subscribe();
      backend.expectOne(url).flush({});
    });
  }
});
