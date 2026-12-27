import { Routes } from "@angular/router";

const osiRoutes: Routes = [
  {
    path: "dashboard",
    title: "Panel OSI",
    data: { requiredPermissions: ["view_admin_dashboard"] },
    loadComponent: () =>
      import("../admin/dashboard/dashboard"),
  },
  {
    path: "roles-accesos",
    title: "Matriz de Roles",
    data: { requiredPermissions: ["manage_permissions"] },
    loadComponent: () =>
      import("../admin/permisos/gestion-permisos"),
  },
  {
    path: "inventario-activos",
    title: "Inventario de Activos",
    data: { requiredPermissions: ["risk_matrix_access"] },
    loadComponent: () =>
      import("./inventario-activos/inventario-activos"),
  },
  {
    path: "matriz-riesgos",
    title: "Matriz de Riesgos",
    data: { requiredPermissions: ["risk_matrix_access"] },
    loadComponent: () =>
      import("./matriz-riesgos/matriz-riesgos"),
  },
  {
    path: "",
    redirectTo: "dashboard",
    pathMatch: "full",
  },
];

export default osiRoutes;
