import { HttpClient, HttpParams } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { environment } from "@env";
import { formatIsoDate } from "@shared/utils/date.utils";
import { downloadBlob } from "@shared/utils/file-download.utils";
import { map } from "rxjs";

@Injectable({
  providedIn: "root",
})
export class GenerarReportes {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/reportes`;

  downloadDiario(fecha: Date) {
    const formattedDate = formatIsoDate(fecha);
    const params = new HttpParams().set("fecha", formattedDate);

    return this.http
      .get(`${this.API_URL}/diario`, {
        params,
        responseType: "blob",
      })
      .pipe(
        map((blob) =>
          downloadBlob(blob, `diario_operativo_${formattedDate}.pdf`),
        ),
      );
  }

  downloadFichaClinica(historialId: number) {
    return this.http
      .get(`${this.API_URL}/fichas-clinicas/${historialId}`, {
        responseType: "blob",
      })
      .pipe(
        map((blob) => downloadBlob(blob, `ficha_clinica_${historialId}.pdf`)),
      );
  }

  downloadKardex(startDate: Date, endDate: Date) {
    const params = new HttpParams()
      .set("start_date", formatIsoDate(startDate))
      .set("end_date", formatIsoDate(endDate));

    return this.http
      .get(`${this.API_URL}/kardex`, {
        params,
        responseType: "blob",
      })
      .pipe(map((blob) => downloadBlob(blob, `kardex_inventario.pdf`)));
  }
}
