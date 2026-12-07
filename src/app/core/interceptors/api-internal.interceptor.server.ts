import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, map, throwError } from 'rxjs';
import { SERVER_RUNTIME_CONFIG } from '../config/runtime-config.server';

/** Registered only in app.config.server: service/cache keys always use public URLs. */
export const apiInternalInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(SERVER_RUNTIME_CONFIG);
  const apiPrefix = `${config.publicApiUrl}/api/`;
  if (config.internalApiUrl === config.publicApiUrl || !req.url.startsWith(apiPrefix)) {
    return next(req);
  }
  const internalUrl = config.internalApiUrl + req.url.slice(config.publicApiUrl.length);
  return next(req.clone({ url: internalUrl })).pipe(
    // Never expose the transport URL through HttpResponse.url or HttpErrorResponse.url.
    map(event => event instanceof HttpResponse ? event.clone({ url: req.urlWithParams }) : event),
    catchError((error: unknown) => throwError(() => error instanceof HttpErrorResponse
      ? new HttpErrorResponse({
        error: error.error, headers: error.headers, status: error.status,
        statusText: error.statusText, url: req.urlWithParams,
      })
      : error)),
  );
};
