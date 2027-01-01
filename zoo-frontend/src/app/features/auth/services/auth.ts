import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { from, map, Observable, switchMap } from "rxjs";
import { EncryptionService } from "@core/services/encryption.service";
import {
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordRequest,
  TokenResponse,
  UpdateProfileRequest,
  VerifyLogin2FARequest,
  ChangePasswordRequestCodeResponse,
  ChangePasswordWithCodeRequest,
} from "@models/usuario/request_response.model";
import { Usuario } from "@models/usuario/usuario.model";
import { PasswordHistoryEntry } from "@models/usuario/password-history.model";
import { environment } from "@env";
import {
  BackendUpdateProfileRequest,
  UsuarioBackendResponse,
  UsuarioAdapter,
} from "@adapters/usuario";

@Injectable({
  providedIn: "root",
})
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly encryption = inject(EncryptionService);
  private readonly apiUrl = `${environment.apiUrl}`;
  private readonly authUrl = `${this.apiUrl}/auth`;

  register(
    email: string,
    username: string,
    phoneNumber: string,
    password?: string,
    generate_password: boolean = false,
    recaptchaToken?: string,
  ): Observable<RegisterResponse> {
    const registerData: RegisterRequest = { email, username, phone_number: phoneNumber };
    if (password !== undefined) registerData.password = password;
    if (generate_password) registerData.generate_password = true;
    if (recaptchaToken) registerData.recaptcha_token = recaptchaToken;
    return this.http.post<RegisterResponse>(`${this.authUrl}/register`, registerData);
  }

  login(identifier: string, password: string, recaptchaToken?: string): Observable<LoginResponse> {
    const loginData: LoginRequest = { identifier, password };
    if (recaptchaToken) {
      loginData.recaptcha_token = recaptchaToken;
    }
    return this.http.post<LoginResponse>(`${this.authUrl}/login`, loginData);
  }

  verifyLogin2FA(data: VerifyLogin2FARequest): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(
      `${this.authUrl}/2fa/verify-login`,
      data,
    );
  }

  refreshToken(): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(
      `${this.authUrl}/refresh`,
      {},
      { withCredentials: true },
    );
  }

  logout(): Observable<LogoutResponse> {
    return this.http
      .post<string>(`${this.authUrl}/logout`, {}, { withCredentials: true })
      .pipe(map((apiResponse) => ({ msg: apiResponse })));
  }

  getProfile(): Observable<Usuario> {
    return this.http
      .get<UsuarioBackendResponse>(`${this.authUrl}/me`)
      .pipe(map((backendUser) => UsuarioAdapter.fromBackend(backendUser)));
  }

  updateProfile(updateData: UpdateProfileRequest): Observable<Usuario> {
    const backendRequest: BackendUpdateProfileRequest =
      UsuarioAdapter.toUpdateProfileRequest(updateData);

    return this.http
      .put<UsuarioBackendResponse>(
        `${this.authUrl}/update-profile`,
        backendRequest,
      )
      .pipe(map((backendUser) => UsuarioAdapter.fromBackend(backendUser)));
  }

  forgotPassword(identifier: string): Observable<string> {
    const requestData: ForgotPasswordRequest = { identifier };
    return this.http.post<string>(
      `${this.authUrl}/forgot-password`,
      requestData,
    );
  }

  resetPassword(identifier: string, code: string, new_password: string): Observable<string> {
    const requestData: ResetPasswordRequest = { identifier, code, new_password };
    return this.http.post<string>(
      `${this.authUrl}/reset-password`,
      requestData,
    );
  }

  verifyEmail(phoneNumber: string, code: string, recaptchaToken?: string): Observable<any> {
    return this.http.post<any>(`${this.authUrl}/verify-phone`, {
      phone_number: phoneNumber,
      code,
      recaptcha_token: recaptchaToken,
    });
  }

  getPasswordHistory(userId: string, limit: number = 10): Observable<PasswordHistoryEntry[]> {
    return this.http.get<Array<{id: number; user_id: string; password_hash: string; created_at: string}>>(
      `${environment.apiUrl}/admin_users/users/${userId}/password-history`,
      { params: { limit: limit.toString() } }
    ).pipe(map(entries => entries.map(({ password_hash: _, ...rest }) => rest)));
  }

  clearPasswordHistory(userId: string): Observable<{msg: string}> {
    return this.http.delete<{msg: string}>(
      `${environment.apiUrl}/admin_users/users/${userId}/password-history`
    );
  }

  requestChangePasswordCode(): Observable<ChangePasswordRequestCodeResponse> {
    return this.http.post<ChangePasswordRequestCodeResponse>(
      `${environment.apiUrl}/security/change-password/request-code`,
      {}
    );
  }

  changePasswordWithCode(data: ChangePasswordWithCodeRequest): Observable<{message: string}> {
    return this.http.post<{message: string}>(
      `${environment.apiUrl}/security/change-password/verify-and-change`,
      data
    );
  }

  changePasswordWithCodeEncrypted(
    currentPassword: string,
    newPassword: string,
    code: string,
  ): Observable<{ message: string }> {
    return from(
      Promise.all([
        this.encryption.encrypt(currentPassword),
        this.encryption.encrypt(newPassword),
      ]),
    ).pipe(
      switchMap(([current_password, new_password]) =>
        this.changePasswordWithCode({ current_password, new_password, code }),
      ),
    );
  }

  updatePhone(phoneNumber: string): Observable<{message: string}> {
    return this.http.patch<{message: string}>(
      `${this.authUrl}/update-phone`,
      { phone_number: phoneNumber }
    );
  }
}
