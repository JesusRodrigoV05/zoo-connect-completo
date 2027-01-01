import { AbstractControl, ValidatorFn } from "@angular/forms";

export function passwordMatchValidator(
  passwordKey = "password",
  confirmKey = "confirmPassword",
  syncConfirmError = false,
): ValidatorFn {
  return (form: AbstractControl) => {
    const passwordControl = form.get(passwordKey);
    const confirmControl = form.get(confirmKey);
    const password = passwordControl?.value;
    const confirmPassword = confirmControl?.value;

    if (syncConfirmError) {
      if (password !== confirmPassword) {
        if (confirmControl) {
          confirmControl.setErrors({
            ...(confirmControl.errors ?? {}),
            passwordMismatch: true,
          });
        }
        return { passwordMismatch: true };
      }

      if (confirmControl?.errors?.["passwordMismatch"]) {
        const { passwordMismatch: _, ...rest } = confirmControl.errors;
        confirmControl.setErrors(Object.keys(rest).length ? rest : null);
      }
      return null;
    }

    return password && confirmPassword && password !== confirmPassword
      ? { passwordMismatch: true }
      : null;
  };
}

export function isControlInvalid(
  control: AbstractControl | null | undefined,
  submitted = false,
): boolean {
  return !!(control?.invalid && (control.dirty || control.touched || submitted));
}
