import { Routes } from "@angular/router";

export default [
  {
    path: "dashboard",
    title: "Dashboard Veterinario",
    loadComponent: () => import("./dashboard/dashboard"),
  },
  {
    path: "dietas",
    data: { requiredPermissions: ["medical_diets"] },
    loadComponent: () => import("./dietas/gestion-dietas"),
    children: [
      {
        path: "",
        redirectTo: "lista",
        pathMatch: "full",
      },
      {
        path: "crear",
        loadComponent: () =>
          import("./dietas/crear-dieta/crear-dieta"),
      },
      {
        path: "editar/:id",
        loadComponent: () =>
          import("./dietas/crear-dieta/crear-dieta"),
      },
      {
        path: "lista",
        title: "Lista de Dietas",
        loadComponent: () =>
          import("./dietas/lista-dietas/lista-dietas"),
      },
    ],
  },
  {
    path: "mis-tareas",
    title: "Mis Tareas",
    data: { requiredPermissions: ["medical_my_tasks"], tourKey: "vet-mis-tareas" },
    loadComponent: () => import("@shared/components/mis-tareas/mis-tareas"),
  },
  {
    path: "historiales",
    data: { requiredPermissions: ["medical_clinical_records"] },
    loadComponent: () => import("./historiales/gestion-historiales"),
    children: [
      {
        path: "",
        redirectTo: "lista",
        pathMatch: "full",
      },
      {
        path: "lista",
        title: "Historiales Clínicos",
        loadComponent: () =>
          import("./historiales/historial/lista-historiales/lista-historiales"),
      },
      {
        path: "crear",
        title: "Nuevo Historial",
        loadComponent: () =>
          import("./historiales/historial/crear-historial/crear-historial"),
      },
      {
        path: "configuracion",
        children: [
          {
            path: "tipos-atencion",
            title: "Configurar Tipos de Atención",
            loadComponent: () =>
              import("./historiales/configuracion/tipos-atencion/tipos-atencion"),
          },
          {
            path: "tipos-examen",
            title: "Configurar Tipos de Examen",
            loadComponent: () =>
              import("./historiales/configuracion/tipos-examen/tipos-examen"),
          },
        ],
      },
    ],
  },
  {
    path: "historiales/:id",
    title: "Detalle Historial",
    data: { requiredPermissions: ["medical_clinical_records"] },
    loadComponent: () =>
      import("./historiales/historial/detalle-historial/detalle-historial"),
  },
  {
    path: "",
    redirectTo: "mis-tareas",
    pathMatch: "full",
  },
] as Routes;
