import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { MenuButton } from "@models/common";
import { AuthStore } from "@stores/auth.store";
import { ButtonModule } from "primeng/button";

@Component({
  selector: "zoo-nav-menu",
  imports: [ButtonModule, RouterLink, RouterLinkActive],
  templateUrl: "./nav-menu.html",
  styleUrl: "./nav-menu.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavMenu {
  private readonly authStore = inject(AuthStore);
  buttons = input.required<MenuButton[]>();

  protected readonly visibleButtons = computed(() =>
    this.buttons().filter(
      (button) =>
        !button.permisos?.length ||
        button.permisos.every((permiso) => this.authStore.hasPermission(permiso)),
    ),
  );
}
