import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { ButtonModule } from "primeng/button";
import { InformationAsset } from "../../../services/information-asset.service";
import { assetCriticality } from "../../matriz-riesgos.utils";

@Component({
  selector: "zoo-risk-assets-tab",
  imports: [ButtonModule],
  templateUrl: "./risk-assets-tab.html",
  styleUrl: "./risk-assets-tab.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskAssetsTab {
  readonly assets = input.required<InformationAsset[]>();
  readonly createAsset = output<void>();

  protected readonly assetCriticality = assetCriticality;
}
