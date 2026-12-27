import { Routes } from '@angular/router';

export default [
  {
    path: 'usuarios',
    title: 'Gestión de Usuarios',
    data: { requiredPermissions: ['manage_users'] },
    loadChildren: () => import('./usuarios/usuarios.routes'),
  },
  {
    path: 'animales',
    title: 'Gestión de Animales',
    data: { requiredPermissions: ['manage_animal_catalog'] },
    loadChildren: () => import('./animales/animales.routes'),
  },
  {
    path: 'dashboard',
    title: 'Dashboard',
    data: { requiredPermissions: ['view_admin_dashboard'] },
    loadComponent: () => import('./dashboard/dashboard'),
  },
  {
    path: 'encuestas',
    title: 'Encuestas',
    data: { requiredPermissions: ['manage_surveys'] },
    loadChildren: () => import('./encuestas/encuestas.routes'),
  },
  {
    path: 'reportes',
    title: 'Gestión de Reportes',
    data: { requiredPermissions: ['view_inventory'] },
    loadComponent: () => import('./reportes/gestion-reportes'),
  },
  {
    path: 'audit',
    redirectTo: 'audit/seguridad',
    pathMatch: 'full',
  },
  {
    path: 'audit/aplicacion',
    title: 'Log de Aplicación',
    data: {
      requiredPermissions: ['audit_application_logs'],
      logType: 'application',
    },
    loadComponent: () => import('./auditoria/auditoria'),
  },
  {
    path: 'audit/seguridad',
    title: 'Log de Seguridad',
    data: { requiredPermissions: ['audit_security_logs'], logType: 'security' },
    loadComponent: () => import('./auditoria/auditoria'),
  },
  {
    path: 'permisos',
    title: 'Matriz de Roles',
    data: { requiredPermissions: ['manage_permissions'] },
    loadComponent: () => import('./permisos/gestion-permisos'),
  },
  {
    path: 'matriz-riesgos',
    title: 'Matriz de Riesgos',
    data: { requiredPermissions: ['risk_matrix_access'] },
    loadComponent: () => import('../osi/matriz-riesgos/matriz-riesgos'),
  },
  {
    path: 'roles',
    data: { requiredPermissions: ['manage_permissions'] },
    loadChildren: () => import('./roles/roles.routes'),
  },
  {
    path: 'inventario',
    data: { requiredPermissions: ['manage_inventory'] },
    loadChildren: () => import('./inventario/inventario.routes'),
  },
  {
    path: 'tareas',
    data: { requiredPermissions: ['manage_tasks'] },
    loadChildren: () => import('./tareas/tareas.routes'),
  },
  {
    path: 'noticias',
    loadChildren: () => import('./noticias/noticias.routes'),
  },
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
] as Routes;
