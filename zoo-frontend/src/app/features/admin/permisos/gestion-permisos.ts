import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { ButtonModule } from "primeng/button";
import { InputTextModule } from "primeng/inputtext";
import { TagModule } from "primeng/tag";
import { ProgressSpinnerModule } from "primeng/progressspinner";
import { forkJoin, finalize, of, switchMap } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { MainContainer } from "@app/shared/components/main-container";
import { PermissionCatalogItem } from "../services/permissions";
import {
  AdminRolesService,
  RoleDetail,
  RolePermissionToggle,
} from "../services/admin-roles";
import { ShowToast } from "@app/shared/services";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { AuthStore } from "@stores/auth.store";
import {
  ACCESS_GROUPS,
  AccessGroup,
  AccessSubColumn,
  STANDALONE_COLUMNS,
  StandaloneAccessColumn,
  applyRolePermissionCodes,
  roleHasPermission,
} from "./permission-matrix.config";

@Component({
  selector: "app-gestion-permisos",
  imports: [
    CommonModule,
    ButtonModule,
    InputTextModule,
    TagModule,
    ProgressSpinnerModule,
    MainContainer,
  ],
  templateUrl: "./gestion-permisos.html",
  styleUrl: "./gestion-permisos.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class GestionPermisos {
  private readonly service = inject(AdminRolesService);
  private readonly toast = inject(ShowToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly onboarding = inject(OnboardingService);
  private readonly authStore = inject(AuthStore);

  protected readonly accessGroups = ACCESS_GROUPS;
  protected readonly standaloneColumns = STANDALONE_COLUMNS;
  protected readonly loading = signal(true);
  protected readonly savingRoleId = signal<number | null>(null);
  protected readonly search = signal("");
  protected readonly roles = signal<RoleDetail[]>([]);
  protected readonly permissions = signal<PermissionCatalogItem[]>([]);
  protected readonly dirtyRoles = signal<Record<number, boolean>>({});

  protected readonly leafColumnCount = computed(
    () =>
      this.accessGroups.reduce(
        (count, group) => count + group.children.length,
        0,
      ) + this.standaloneColumns.length,
  );

  protected readonly filteredRoles = computed(() => {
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

  protected loadMatrix(): void {
    this.loading.set(true);

    forkJoin({
      catalog: this.service.getPermissionCatalog(),
      rolesPage: this.service.getRoles(1, 100, {
        search: this.search() || undefined,
      }),
    })
      .pipe(
        switchMap(({ catalog, rolesPage }) => {
          this.permissions.set(catalog);
          const roleRequests = rolesPage.items.map((role) =>
            this.service.getRolePermissions(role.id),
          );
          return roleRequests.length
            ? forkJoin(roleRequests)
            : of([] as RoleDetail[]);
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (roles) => {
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

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-permisos-osi");
  }

  protected onSearchChange(value: string): void {
    this.search.set(value);
  }

  protected isGroupEnabled(role: RoleDetail, group: AccessGroup): boolean {
    return group.headerPermissionCodes.every((code) =>
      roleHasPermission(role, code),
    );
  }

  protected isSubColumnAllowed(
    role: RoleDetail,
    subColumn: AccessSubColumn,
  ): boolean {
    return subColumn.permissionCodes.every((code) =>
      roleHasPermission(role, code),
    );
  }

  protected isStandaloneAllowed(
    role: RoleDetail,
    column: StandaloneAccessColumn,
  ): boolean {
    return column.permissionCodes.every((code) =>
      roleHasPermission(role, code),
    );
  }

  protected toggleGroup(
    roleId: number,
    group: AccessGroup,
    checked: boolean,
  ): void {
    const childCodes = group.children.flatMap((child) => child.permissionCodes);
    this.updateRolePermissionCodes(
      roleId,
      [...group.headerPermissionCodes, ...(checked ? [] : childCodes)],
      checked,
    );
  }

  protected toggleSubColumn(
    roleId: number,
    subColumn: AccessSubColumn,
    checked: boolean,
  ): void {
    this.updateRolePermissionCodes(roleId, subColumn.permissionCodes, checked);
  }

  protected toggleStandalone(
    roleId: number,
    column: StandaloneAccessColumn,
    checked: boolean,
  ): void {
    this.updateRolePermissionCodes(roleId, column.permissionCodes, checked);
  }

  protected saveRolePermissions(role: RoleDetail): void {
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
