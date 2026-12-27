export interface HttpValidationDetailItem {
  msg?: string;
}

export interface HttpErrorBody {
  detail?: string | HttpValidationDetailItem[] | { status?: string; phone_number?: string };
  message?: string;
}

export interface HttpErrorLike {
  status?: number;
  message?: string;
  error?: HttpErrorBody | null;
}

export function asHttpErrorLike(error: unknown): HttpErrorLike {
  if (typeof error === "object" && error !== null) {
    return error as HttpErrorLike;
  }
  return {};
}

export function extractHttpErrorMessage(
  error: unknown,
  fallback = "Revisa los datos e intenta nuevamente.",
): string {
  if (typeof error === "string" && error.trim()) {
    return error;
  }

  const httpError = asHttpErrorLike(error);
  const detail = httpError.error?.detail;

  if (Array.isArray(detail)) {
    return detail[0]?.msg || fallback;
  }

  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (typeof httpError.error?.message === "string" && httpError.error.message.trim()) {
    return httpError.error.message;
  }

  if (typeof httpError.message === "string" && httpError.message.trim()) {
    return httpError.message;
  }

  return fallback;
}
