import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from "@angular/common/http";
import { inject } from "@angular/core";
import {
  BehaviorSubject,
  Observable,
  catchError,
  filter,
  finalize,
  from,
  switchMap,
  take,
  throwError,
} from "rxjs";
import { AuthStore } from "@stores/auth.store";
import { LoginResponse } from "@models/usuario/request_response.model";
import { environment } from "@env";

interface AuthStoreHandle {
  refreshTokens(): Promise<LoginResponse>;
  logoutSilently(): void;
  accessToken(): string | null;
}

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

function resetRefreshState(): void {
  isRefreshing = false;
  refreshTokenSubject.next(null);
}

function addAuthHeader(
  request: HttpRequest<unknown>,
  token: string,
): HttpRequest<unknown> {
  return request.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
    },
  });
}

function isAuthRoute(url: string): boolean {
  const authPaths = [
    "/auth/login",
    "/auth/register",
    "/auth/refresh",
    "/auth/forgot-password",
    "/auth/reset-password",
    "/auth/2fa/verify-login",
  ];
  return authPaths.some((path) => url.endsWith(path));
}

function handle401Error(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  authStore: AuthStoreHandle,
): Observable<HttpEvent<unknown>> {
  if (isRefreshing) {
    return refreshTokenSubject.pipe(
      filter((token): token is string => token !== null),
      take(1),
      switchMap((jwt) => next(addAuthHeader(request, jwt))),
      catchError((err: unknown) => {
        authStore.logoutSilently();
        return throwError(() => err);
      }),
    );
  }

  isRefreshing = true;
  refreshTokenSubject.next(null);

  return from(authStore.refreshTokens()).pipe(
    switchMap((response: LoginResponse) => {
      const newAccessToken = response.access_token;
      refreshTokenSubject.next(newAccessToken);
      return next(addAuthHeader(request, newAccessToken));
    }),
    catchError((error: unknown) => throwError(() => error)),
    finalize(() => resetRefreshState()),
  );
}

export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> => {
  const authStore = inject(AuthStore);

  let modifiedReq = req;
  if (
    req.url.startsWith(environment.apiUrl) ||
    req.url.startsWith("/zooconnect")
  ) {
    modifiedReq = req.clone({
      withCredentials: true,
    });
  }

  if (isAuthRoute(modifiedReq.url)) {
    return next(modifiedReq);
  }

  const token = authStore.accessToken();
  if (!token) {
    return next(modifiedReq);
  }

  const reqWithAuth = addAuthHeader(modifiedReq, token);

  return next(reqWithAuth).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        if (isAuthRoute(reqWithAuth.url)) {
          if (reqWithAuth.url.endsWith("/auth/refresh")) {
            authStore.logoutSilently();
          }
          return throwError(() => error);
        }
        return handle401Error(modifiedReq, next, authStore);
      }
      return throwError(() => error);
    }),
  );
};
