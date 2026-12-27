import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthStore } from "../stores/auth.store";

export const authGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const authStore = inject(AuthStore);
  const requiredRoles = route.data["requiredRoles"] as string[] | undefined;

  if (authStore.accessToken() && !authStore.usuario()) {
    await authStore.loadUserProfile();
  }

  if (!authStore.isAuthenticated()) {
    return router.createUrlTree(["/login"], {
      queryParams: { returnUrl: state.url },
    });
  }

  if (requiredRoles && requiredRoles.length > 0) {
    const userRole = authStore.userRole();
    const userRoleName = userRole?.nombre?.toLowerCase();
    const normalizedRequired = requiredRoles.map((r) => r.toLowerCase());

    if (!userRoleName || !normalizedRequired.includes(userRoleName)) {
      return router.parseUrl("/inicio");
    }
  }

  return true;
};

export const loggedGuard: CanActivateFn = () => {
  const router = inject(Router);
  const authStore = inject(AuthStore);

  if (authStore.isAuthenticated()) {
    return router.parseUrl("/inicio");
  }

  return true;
};
