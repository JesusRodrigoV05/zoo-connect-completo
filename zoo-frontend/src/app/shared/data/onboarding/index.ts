import { DriveStep } from "driver.js";
import { buildAdminCatalogTours } from "./admin-catalog.tours";
import { ADMIN_CORE_TOURS } from "./admin-core.tours";
import { OPERACIONES_TOURS } from "./operaciones.tours";
import { PUBLIC_TOURS } from "./public.tours";
import { AdminTourKey } from "./tour-keys";

export type { AdminTourKey } from "./tour-keys";

export function getOnboardingTours(
  moveNext: () => void,
): Record<AdminTourKey, DriveStep[]> {
  return {
    ...PUBLIC_TOURS,
    ...ADMIN_CORE_TOURS,
    ...buildAdminCatalogTours(moveNext),
    ...OPERACIONES_TOURS,
  } as Record<AdminTourKey, DriveStep[]>;
}
