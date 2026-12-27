import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  computed,
  afterNextRender,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { Loader } from "@app/shared/components";
import { ButtonModule } from "primeng/button";
import { ConfirmDialogModule } from "primeng/confirmdialog";
import { DataViewModule, DataViewPageEvent } from "primeng/dataview";
import { PaginatorModule } from "primeng/paginator";
import { SelectButtonModule } from "primeng/selectbutton";
import { ProveedorItem } from "../proveedor-item/proveedor-item";
import { ProveedoresStore } from "@app/features/private/admin/stores/admin-proveedores.store";
import { ConfirmationService } from "primeng/api";
import { ZooConfirmationService } from "@app/shared/services/zoo-confirmation-service";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { AuthStore } from "@stores/auth.store";

@Component({
  selector: "app-lista-proveedor",
  imports: [
    DataViewModule,
    ButtonModule,
    SelectButtonModule,
    PaginatorModule,
    ConfirmDialogModule,
    RouterLink,
    FormsModule,
    Loader,
    ProveedorItem,
  ],
  templateUrl: "./lista-proveedor.html",
  styleUrl: "../../../../../../../../shared/styles/lista-styles.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ConfirmationService],
})
export default class ListaProveedor implements OnInit {
  readonly store = inject(ProveedoresStore);
  readonly router = inject(Router);
  readonly authStore = inject(AuthStore);

  confirmation = inject(ZooConfirmationService);
  private readonly onboarding = inject(OnboardingService);

  layout: "list" | "grid" = "list";
  layoutOptions = [
    { icon: "pi pi-list", value: "list" },
    { icon: "pi pi-table", value: "grid" },
  ];

  protected readonly canCreateSuppliers = computed(() =>
    this.authStore.hasPermission("inventory_create_supplier"),
  );

  ngOnInit() {


    this.store.loadItems();
  }

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-inventario-proveedor-lista");
  }

  onPageChange(event: DataViewPageEvent) {
    const page = event.first / event.rows + 1;
    this.store.setPage(page, event.rows);
  }

  confirmDelete(id: number) {
    this.confirmation.delete({
      message: "¿Estás seguro de eliminar este proveedor?",
      accept: () => this.store.deleteItem(id),
    });
  }

  editProveedor(id: number) {
    this.router.navigate(["admin/inventario/proveedor/editar", id]);
  }
}
