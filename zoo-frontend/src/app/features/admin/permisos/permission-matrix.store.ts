import { DestroyRef, Injectable, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ShowToast } from "@app/shared/services";
import { AuthStore } from "@stores/auth.store";
import { finalize } from "rxjs";
import {
  AdminRolesService,
  RoleDetail,
  RolePermissionToggle,
} from "../services/admin-roles";
import { PermissionCatalogItem } from "../services/permissions";
import {
  ACCESS_GROUPS,
  AccessGroup,
  AccessSubColumn,
  STANDALONE_COLUMNS,
  StandaloneAccessColumn,
  applyRolePermissionCodes,
  roleHasPermission,
} from "./permission-matrix.config";

@Injectable()
export class PermissionMatrixStore {
  private readonly service = inject(AdminRolesService);
  private readonly toast = inject(ShowToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authStore = inject(AuthStore);

  readonly accessGroups = ACCESS_GROUPS;
  readonly standaloneColumns = STANDALONE_COLUMNS;
  readonly loading = signal(true);
  readonly savingRoleId = signal<number | null>(null);
  readonly search = signal("");
  readonly roles = signal<RoleDetail[]>([]);
  readonly permissions = signal<PermissionCatalogItem[]>([]);
  readonly dirtyRoles = signal<Record<number, boolean>>({});

  readonly leafColumnCount = computed(
    () =>
      this.accessGroups.reduce(
        (count, group) => count + group.children.length,
        0,
      ) + this.standaloneColumns.length,
  );

  readonly filteredRoles = computed(() => {
    const query = this.search().trim().toLowerCase();
    const roles = this.roles();

    if (!query) {
      return roles;
    }

    return roles.filter((role) => role.name.toLowerCase().includes(query));
  });

  constructor() {
    this.loadMatrix();
  }

  loadMatrix(): void {
    this.loading.set(true);

    this.service
      .getPermissionMatrix(this.search() || undefined)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ catalog, roles }) => {
          this.permissions.set(catalog);
          this.roles.set(roles);
          this.dirtyRoles.set({});
        },
        error: () => {
          this.toast.showError(
            "Error",
            "No se pudo cargar la matriz de permisos por rol",
          );
        },
      });
  }

  setSearch(value: string): void {
    this.search.set(value);
  }

  isGroupEnabled(role: RoleDetail, group: AccessGroup): boolean {
    return group.headerPermissionCodes.every((code) =>
      roleHasPermission(role, code),
    );
  }

  isSubColumnAllowed(role: RoleDetail, subColumn: AccessSubColumn): boolean {
    return subColumn.permissionCodes.every((code) =>
      roleHasPermission(role, code),
    );
  }

  isStandaloneAllowed(
    role: RoleDetail,
    column: StandaloneAccessColumn,
  ): boolean {
    return column.permissionCodes.every((code) =>
      roleHasPermission(role, code),
    );
  }

  toggleGroup(roleId: number, group: AccessGroup, checked: boolean): void {
    const childCodes = group.children.flatMap((child) => child.permissionCodes);
    this.updateRolePermissionCodes(
      roleId,
      [...group.headerPermissionCodes, ...(checked ? [] : childCodes)],
      checked,
    );
  }

  toggleSubColumn(
    roleId: number,
    subColumn: AccessSubColumn,
    checked: boolean,
  ): void {
    this.updateRolePermissionCodes(roleId, subColumn.permissionCodes, checked);
  }

  toggleStandalone(
    roleId: number,
    column: StandaloneAccessColumn,
    checked: boolean,
  ): void {
    this.updateRolePermissionCodes(roleId, column.permissionCodes, checked);
  }

  saveRolePermissions(role: RoleDetail): void {
    this.savingRoleId.set(role.id);

    const payload: RolePermissionToggle[] = this.permissions().map(
      (permission) => {
        const existingPermission = role.permissions.find(
          (rolePermission) => rolePermission.id === permission.id,
        );

        return {
          permission_id: permission.id,
          allowed: existingPermission?.allowed ?? false,
        };
      },
    );

    this.service
      .updateRolePermissions(role.id, payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingRoleId.set(null)),
      )
      .subscribe({
        next: (updatedRole) => {
          this.roles.update((roles) =>
            roles.map((item) =>
              item.id === updatedRole.id ? updatedRole : item,
            ),
          );
          this.dirtyRoles.update((state) => {
            const next = { ...state };
            delete next[role.id];
            return next;
          });
          if (this.authStore.userRole()?.id === updatedRole.id) {
            void this.authStore.loadUserProfile();
          }
          this.toast.showSuccess(
            "Permisos actualizados",
            `Se guardaron los permisos del rol ${updatedRole.name}`,
          );
        },
        error: () => {
          this.toast.showError(
            "Error",
            "No se pudieron guardar los permisos del rol",
          );
        },
      });
  }

  private updateRolePermissionCodes(
    roleId: number,
    permissionCodes: string[],
    allowed: boolean,
  ): void {
    const catalog = this.permissions();
    this.roles.update((roles) =>
      roles.map((role) =>
        role.id === roleId
          ? applyRolePermissionCodes(role, catalog, permissionCodes, allowed)
          : role,
      ),
    );
    this.dirtyRoles.update((state) => ({ ...state, [roleId]: true }));
  }
}
