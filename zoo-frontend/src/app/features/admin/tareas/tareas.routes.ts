import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./gestion-tareas'),
    children: [
      {
        path: '',
        redirectTo: 'operaciones',
        pathMatch: 'full',
      },
      {
        path: 'operaciones',
        data: { requiredPermissions: ['tasks_operations_board'] },
        loadComponent: () => import('./tablero/tablero'),
      },
      {
        path: 'planificador',
        children: [
          {
            path: '',
            data: { requiredPermissions: ['tasks_routines_planner'] },
            loadComponent: () => import('./rutina/planificador/planificador'),
          },
          {
            path: 'crear',
            loadComponent: () => import('./rutina/crear-rutina/crear-rutina'),
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./rutina/crear-rutina/crear-rutina'),
          },
        ],
      },
      {
        path: 'configuracion',
        data: { requiredPermissions: ['tasks_types_config'] },
        loadComponent: () => import('./configuracion/configuracion'),
      },
    ],
  },
] as Routes;
