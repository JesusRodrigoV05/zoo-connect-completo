import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EncryptionService } from '@core/services/encryption.service';
import { environment } from '@env';
import { from, Observable, switchMap } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RestorePassword {
  private readonly http = inject(HttpClient);
  private readonly encryption = inject(EncryptionService);
  private readonly apiUrl = `${environment.apiUrl}`;
  private readonly authUrl = `${this.apiUrl}/auth`;

  forgotPassword(identifier: string, recaptchaToken?: string): Observable<{ msg: string }> {
    return this.http.post<{ msg: string }>(`${this.authUrl}/forgot-password`, {
      identifier,
      recaptcha_token: recaptchaToken,
    });
  }

  resetPassword(identifier: string, code: string, newPassword: string, recaptchaToken?: string): Observable<{ msg?: string; access_token?: string; token_type?: string }> {
    return this.http.post<{ msg?: string; access_token?: string; token_type?: string }>(`${this.authUrl}/reset-password`, {
      identifier,
      code,
      new_password: newPassword,
      recaptcha_token: recaptchaToken
    });
  }

  resetPasswordEncrypted(
    identifier: string,
    code: string,
    newPassword: string,
    recaptchaToken?: string,
  ): Observable<{ msg?: string; access_token?: string; token_type?: string }> {
    return from(this.encryption.encrypt(newPassword)).pipe(
      switchMap((encryptedPassword) =>
        this.resetPassword(identifier, code, encryptedPassword, recaptchaToken),
      ),
    );
  }
}
