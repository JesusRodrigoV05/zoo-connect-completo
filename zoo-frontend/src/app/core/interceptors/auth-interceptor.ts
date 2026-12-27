import {
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpErrorResponse,
} from "@angular/common/http";
import { AuthStore } from "../stores/auth.store";
import { inject, Injectable } from "@angular/core";
import {
  Observable,
  throwError,
  switchMap,
  catchError,
  from,
  finalize,
  map,
  shareReplay,
} from "rxjs";
import { environment } from "@env";

@Injectable({ providedIn: "root" })
export class TokenRefreshState {
  refresh$: Observable<string> | null = null;
}

function addAuthHeader(
  request: HttpRequest<any>,
  token: string,
): HttpRequest<any> {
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
  request: HttpRequest<any>,
  next: HttpHandlerFn,
  authStore: any,
  refreshState: TokenRefreshState,
): Observable<HttpEvent<any>> {
  if (!refreshState.refresh$) {
    refreshState.refresh$ = from(authStore.refreshTokens()).pipe(
      map((response: any) => response.access_token as string),
      catchError((error: any) => {
        authStore.logoutSilently();
        return throwError(() => error);
      }),
      finalize(() => {
        refreshState.refresh$ = null;
      }),
      shareReplay(1),
    );
  }

  return refreshState.refresh$.pipe(
    switchMap((jwt) => next(addAuthHeader(request, jwt))),
  );
}

export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> => {
  const authStore = inject(AuthStore);
  const refreshState = inject(TokenRefreshState);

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
      if (error.status === 401 && !isAuthRoute(reqWithAuth.url)) {
        return handle401Error(modifiedReq, next, authStore, refreshState);
      }
      if (error.status === 403) {
        console.error("Forbidden request:", error);
      }
      return throwError(() => error);
    }),
  );
};
