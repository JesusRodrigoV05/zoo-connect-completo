import { DestroyRef } from "@angular/core";
import { FormControl, FormGroup, Validators } from "@angular/forms";
import { createCooldown } from "./cooldown.utils";
import { formatIsoDate } from "./date.utils";
import { isControlInvalid, passwordMatchValidator } from "./form-validators";

describe("shared utils", () => {
  describe("passwordMatchValidator", () => {
    it("returns passwordMismatch when values differ without mutating confirm errors", () => {
      const form = new FormGroup(
        {
          password: new FormControl("StrongPass123!"),
          confirmPassword: new FormControl("Different123!"),
        },
        { validators: passwordMatchValidator() },
      );

      expect(form.errors).toEqual({ passwordMismatch: true });
      expect(form.get("confirmPassword")?.errors).toBeNull();
    });

    it("syncs and clears passwordMismatch on confirm control when syncConfirmError is true", () => {
      const form = new FormGroup(
        {
          password: new FormControl("StrongPass123!"),
          confirmPassword: new FormControl("Different123!"),
        },
        { validators: passwordMatchValidator("password", "confirmPassword", true) },
      );

      expect(form.errors).toEqual({ passwordMismatch: true });
      expect(form.get("confirmPassword")?.errors).toEqual({ passwordMismatch: true });

      form.get("confirmPassword")?.setValue("StrongPass123!");
      expect(form.errors).toBeNull();
      expect(form.get("confirmPassword")?.errors).toBeNull();
    });

    it("preserves unrelated errors on confirm control when clearing passwordMismatch", () => {
      const confirm = new FormControl("", [Validators.required]);
      const form = new FormGroup(
        {
          password: new FormControl("StrongPass123!"),
          confirmPassword: confirm,
        },
        { validators: passwordMatchValidator("password", "confirmPassword", true) },
      );

      expect(confirm.errors?.["required"]).toBeTrue();
      expect(confirm.errors?.["passwordMismatch"]).toBeTrue();

      form.get("password")?.setValue("");
      expect(confirm.errors?.["required"]).toBeTrue();
      expect(confirm.errors?.["passwordMismatch"]).toBeUndefined();
    });
  });

  describe("isControlInvalid", () => {
    it("returns true only when invalid and dirty, touched, or submitted", () => {
      const control = new FormControl("", [Validators.required]);
      expect(isControlInvalid(control, false)).toBeFalse();
      expect(isControlInvalid(control, true)).toBeTrue();

      control.markAsTouched();
      expect(isControlInvalid(control, false)).toBeTrue();

      control.setValue("ok");
      expect(isControlInvalid(control, true)).toBeFalse();
    });
  });

  describe("formatIsoDate", () => {
    it("formats ISO strings, local Dates, and empty values safely", () => {
      expect(formatIsoDate(null)).toBe("");
      expect(formatIsoDate(undefined)).toBe("");
      expect(formatIsoDate("2026-12-28T15:30:00Z")).toBe("2026-12-28");
      expect(formatIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
      expect(formatIsoDate("invalid-date")).toBe("");
    });
  });

  describe("createCooldown", () => {
    it("counts down and cleans up on destroy", () => {
      jasmine.clock().install();
      try {
        let onDestroyCb: (() => void) | undefined;
        const fakeDestroyRef = {
          onDestroy(cb: () => void) {
            onDestroyCb = cb;
            return () => undefined;
          },
        } as DestroyRef;

        const cooldown = createCooldown(fakeDestroyRef);
        expect(cooldown.remaining()).toBe(0);
        expect(cooldown.active()).toBeFalse();

        cooldown.start(3);
        expect(cooldown.remaining()).toBe(3);
        expect(cooldown.active()).toBeTrue();

        jasmine.clock().tick(2000);
        expect(cooldown.remaining()).toBe(1);

        onDestroyCb?.();
        jasmine.clock().tick(3000);
        expect(cooldown.remaining()).toBe(1);
      } finally {
        jasmine.clock().uninstall();
      }
    });
  });
});
