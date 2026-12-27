import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./gestion-inventario'),
    children: [
      {
        path: 'crear',
        data: { requiredPermissions: ['inventory_create_product'] },
        loadComponent: () => import('./productos/crear-producto/crear-producto'),
      },
      {
        path: 'editar/:id',
        loadComponent: () => import('./productos/crear-producto/crear-producto'),
      },
      {
        path: 'lista',
        data: { requiredPermissions: ['inventory_list_products'] },
        loadComponent: () => import('./productos/lista-producto/lista-producto'),
      },
      {
        path: 'tipo',
        children: [
          {
            path: 'lista',
            data: { requiredPermissions: ['inventory_list_types'] },
            loadComponent: () => import('./tipo-productos/lista-tipos/lista-tipos'),
          },
          {
            path: 'crear',
            loadComponent: () => import('./tipo-productos/crear-tipo/crear-tipo'),
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./tipo-productos/crear-tipo/crear-tipo'),
          },
          {
            path: '',
            redirectTo: 'lista',
            pathMatch: 'full',
          },
        ],
      },
      {
        path: 'proveedor',
        children: [
          {
            path: 'lista',
            data: { requiredPermissions: ['inventory_list_suppliers'] },
            loadComponent: () => import('./proveedor/lista-proveedor/lista-proveedor'),
          },
          {
            path: 'crear',
            data: { requiredPermissions: ['inventory_create_supplier'] },
            loadComponent: () => import('./proveedor/crear-proveedor/crear-proveedor'),
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./proveedor/crear-proveedor/crear-proveedor'),
          },
          {
            path: '',
            redirectTo: 'lista',
            pathMatch: 'full',
          },
        ],
      },
      {
        path: 'unidades',
        children: [
          {
            path: 'lista',
            data: { requiredPermissions: ['inventory_list_units'] },
            loadComponent: () => import('./unidades-medida/lista-unidad/lista-unidad'),
          },
          {
            path: 'crear',
            loadComponent: () => import('./unidades-medida/crear-unidad/crear-unidad'),
          },
          {
            path: 'editar/:id',
            loadComponent: () => import('./unidades-medida/crear-unidad/crear-unidad'),
          },
          {
            path: '',
            redirectTo: 'lista',
            pathMatch: 'full',
          },
        ],
      },
      {
        path: 'transacciones',
        children: [
          {
            path: '',
            redirectTo: 'lista',
            pathMatch: 'full',
          },
          {
            path: 'lista',
            data: { requiredPermissions: ['inventory_movements_history'] },
            loadComponent: () => import('./entradas-salidas/historial/historial'),
          },
          {
            path: 'crear-entrada',
            loadComponent: () => import('./entradas-salidas/crear-entrada/crear-entrada'),
          },
          {
            path: 'crear-salida',
            loadComponent: () => import('./entradas-salidas/crear-salida/crear-salida'),
          },
        ],
      },
      {
        path: '',
        redirectTo: 'lista',
        pathMatch: 'full',
      },
    ],
  },
] as Routes;
