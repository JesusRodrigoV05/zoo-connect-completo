import { DestroyRef, Signal, computed, inject, signal } from "@angular/core";

export interface CooldownHandle {
  readonly remaining: Signal<number>;
  readonly active: Signal<boolean>;
  start(seconds: number): void;
  stop(): void;
}

export function createCooldown(
  destroyRef: DestroyRef = inject(DestroyRef),
): CooldownHandle {
  const remaining = signal(0);
  const active = computed(() => remaining() > 0);
  let timer: ReturnType<typeof setInterval> | undefined;

  const stop = (): void => {
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };

  const start = (seconds: number): void => {
    stop();
    const initial = Math.max(0, Math.floor(seconds));
    remaining.set(initial);
    if (initial === 0) return;

    timer = setInterval(() => {
      const next = Math.max(remaining() - 1, 0);
      remaining.set(next);
      if (next <= 0) stop();
    }, 1000);
  };

  destroyRef.onDestroy(stop);

  return {
    remaining: remaining.asReadonly(),
    active,
    start,
    stop,
  };
}
