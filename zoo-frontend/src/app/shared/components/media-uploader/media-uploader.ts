import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from "@angular/core";
import { ButtonModule } from "primeng/button";
import { CardModule } from "primeng/card";
import { FileUpload, FileUploadModule } from "primeng/fileupload";
import { ImageModule } from "primeng/image";
import { TooltipModule } from "primeng/tooltip";

export interface MediaGalleryItem {
  id: number;
  url: string;
  title: string;
}

@Component({
  selector: "zoo-media-uploader",
  imports: [
    CardModule,
    ButtonModule,
    FileUploadModule,
    ImageModule,
    TooltipModule,
  ],
  templateUrl: "./media-uploader.html",
  styleUrl: "./media-uploader.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaUploader {
  readonly entityName = input<string>("");
  readonly isEditMode = input<boolean>(false);
  readonly isProcessing = input<boolean>(false);
  readonly existingMedia = input<MediaGalleryItem[]>([]);
  readonly galleryTitle = input<string>("Galería Actual");
  readonly headerTourClass = input<string>("");
  readonly sectionTourClass = input<string>("");
  readonly maxFileSize = input<number>(2000000);

  readonly filesChange = output<File[]>();
  readonly deleteMedia = output<number>();
  readonly back = output<void>();
  readonly finish = output<void>();
  readonly startTour = output<void>();

  private readonly fileUploader = viewChild<FileUpload>("fileUploader");

  protected readonly finalizarLabel = computed(() =>
    this.isProcessing() ? "Procesando..." : "Finalizar",
  );
  protected readonly finalizarIcon = computed(() =>
    this.isProcessing() ? "pi pi-spin pi-spinner" : "pi pi-check",
  );
  protected readonly headerClasses = computed(() =>
    this.headerTourClass()
      ? `card-header ${this.headerTourClass()}`
      : "card-header",
  );
  protected readonly sectionClasses = computed(() =>
    this.sectionTourClass()
      ? `form-section ${this.sectionTourClass()}`
      : "form-section",
  );

  protected syncSelectedFiles(): void {
    this.filesChange.emit(this.fileUploader()?.files ?? []);
  }
}
