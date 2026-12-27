import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from "@angular/core";
import { Header } from "@shared/components/header";
import { Footer } from "@shared/components/footer";
import { RouterOutlet } from "@angular/router";
import { AuthStore } from "@stores/auth.store";
import { DrawerModule } from "primeng/drawer";
import { ButtonModule } from "primeng/button";
import { TooltipModule } from "primeng/tooltip";
import {
  NavigationItem,
  SidebarMenu,
} from "@app/shared/components/sidebar-menu/sidebar-menu";
import { buildSidebarMenuItems } from "./navigation-menu.config";

@Component({
  selector: "zoo-layout",
  imports: [
    Header,
    Footer,
    RouterOutlet,
    ButtonModule,
    TooltipModule,
    DrawerModule,
    SidebarMenu,
  ],
  templateUrl: "./layout.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Layout {
  protected authStore = inject(AuthStore);
  protected drawerVisible = signal(false);

  protected readonly navTooltip = computed(() => {
    if (this.authStore.isAdmin()) return "Abrir panel de administración";
    if (this.authStore.isVeterinario()) return "Abrir panel médico";
    if (this.authStore.isCuidador()) return "Abrir panel cuidador";
    if (this.authStore.isOsi()) return "Abrir panel OSI";
    return "Abrir menú";
  });

  puedo = computed<boolean>(() => !this.authStore.isVisitante());

  menuItems = computed<NavigationItem[]>(() =>
    buildSidebarMenuItems(
      (permission) => this.authStore.hasPermission(permission),
      this.authStore.isOsi(),
    ),
  );

  toggleDrawer(): void {
    this.drawerVisible.update((visible) => !visible);
  }
}
