import { Routes } from "@angular/router";

export default [
  {
    path: "mis-tareas",
    title: "Mis Tareas",
    data: { requiredPermissions: ["caregiver_my_tasks"], tourKey: "cuidador-mis-tareas" },
    loadComponent: () => import("@shared/components/mis-tareas/mis-tareas"),
  },
  {
    path: "",
    redirectTo: "mis-tareas",
    pathMatch: "full",
  },
] as Routes;
