export interface MenuButton {
  icono: string;
  texto: string;
  descripcion: string;
  ruta: string;
  exacto?: boolean;
  componente?: any;
  tooltip?: string;
  permisos?: string[];
}
