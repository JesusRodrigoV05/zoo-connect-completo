import { Routes } from "@angular/router";
import { authGuard, loggedGuard, permissionGuard } from "./core/guards";
import { unsavedChangesGuard } from "@guards/unsaved-changes-guard";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () => import("./core/layout/layout"),
    children: [
      {
        path: "",
        redirectTo: "inicio",
        pathMatch: "full",
      },
      {
        path: "inicio",
        title: "Inicio",
        loadComponent: () => import("./features/public/home/home"),
      },
      {
        path: "perfil",
        title: "Perfil",
        loadComponent: () => import("./features/profile/profile"),
        canActivate: [authGuard],
      },
      {
        path: "servicios",
        title: "Servicios",
        loadComponent: () =>
          import("./features/public/servicios/servicios"),
      },
      {
        path: "ajustes",
        title: "Ajustes",
        loadComponent: () => import("./features/settings/settings"),
        canActivate: [authGuard],
        children: [
          {
            path: "perfil",
            title: "Perfil",
            loadComponent: () =>
              import("./features/settings/components/perfil-ajustes/perfil-ajustes"),
          },
          {
            path: "seguridad",
            title: "Seguridad",
            loadComponent: () =>
              import("./features/settings/components/seguridad-ajustes/seguridad-ajustes"),
          },
          {
            path: "notificaciones",
            title: "Notificaciones",
            loadComponent: () =>
              import("./features/settings/components/notificaciones-ajustes/notificaciones-ajustes"),
          },
          {
            path: "",
            redirectTo: "perfil",
            pathMatch: "full",
          },
        ],
      },
      {
        path: "encuestas",
        title: "Encuestas",
        loadComponent: () =>
          import("./features/public/encuestas/encuestas/encuestas"),
        children: [],
      },
      {
        path: "encuestas/:id",
        title: "Encuesta",
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import("./features/public/encuestas/encuesta-detalle/encuesta-detalle"),
      },
      {
        path: "quizzes",
        title: "Quizzes",
        loadComponent: () =>
          import("./features/public/quizzes/quizzes/quizzes"),
      },
      {
        path: "acerca-de",
        title: "Acerca de",
        loadComponent: () => import("./features/public/about/about"),
      },
      {
        path: "animales",
        title: "Animales",
        loadComponent: () =>
          import("./features/public/animales/animales/animales"),
      },
      {
        path: "animales/:id",
        loadComponent: () =>
          import("./features/public/animales/animal-detail/animal-detail"),
      },
    ],
  },
  {
    path: "",
    canActivateChild: [loggedGuard],
    loadChildren: () => import("./features/auth/auth.routes"),
  },
  {
    path: "admin",
    loadComponent: () =>
      import("./core/layout/layout"),
    canActivateChild: [permissionGuard],
    loadChildren: () => import("./features/admin/admin.routes"),
  },
  {
    path: "vet",
    loadComponent: () =>
      import("./core/layout/layout"),
    data: { requiredPermissions: ["manage_veterinary_module"] },
    canActivateChild: [permissionGuard],
    loadChildren: () =>
      import("./features/veterinario/veterinario.routes"),
  },
  {
    path: "cuidador",
    loadComponent: () =>
      import("./core/layout/layout"),
    data: { requiredPermissions: ["manage_tasks"] },
    canActivateChild: [permissionGuard],
    loadChildren: () => import("./features/cuidador/cuidador.routes"),
  },
  {
    path: "osi",
    loadComponent: () =>
      import("./core/layout/layout"),
    data: { requiredPermissions: ["view_admin_dashboard"] },
    canActivateChild: [permissionGuard],
    loadChildren: () => import("./features/osi/osi.routes"),
  },
  {
    path: "404",
    loadComponent: () => import("./features/public/not-found/not-found"),
  },
  {
    path: "**",
    redirectTo: "404",
  },
];
