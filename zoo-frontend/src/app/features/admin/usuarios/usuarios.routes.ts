import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./gestion-usuarios'),
    children: [
      {
        path: 'crear',
        title: 'Crear Usuario',
        data: { requiredPermissions: ['users_create'] },
        loadComponent: () => import('./components/crear-usuario/crear-usuario'),
      },
      {
        path: 'editar/:id',
        title: 'Editar Usuario',
        loadComponent: () => import('./components/crear-usuario/crear-usuario'),
      },
      {
        path: 'lista',
        title: 'Lista de Usuarios',
        data: { requiredPermissions: ['users_list'] },
        loadComponent: () => import('./components/lista-usuarios/lista-usuarios'),
      },
      {
        path: '',
        redirectTo: 'lista',
        pathMatch: 'full',
      },
    ],
  },
] as Routes;
