import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  inject,
  input,
} from "@angular/core";
import AOS from "aos";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

@Directive({
  selector: "[zooSplitText]",
})
export class SplitTextDirective {
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  readonly refreshAos = input(true);

  private split: SplitText | null = null;
  private animation: gsap.core.Tween | null = null;

  constructor() {
    afterNextRender(() => {
      const target = this.elementRef.nativeElement;
      if (!target || this.split) return;

      try {
        if (typeof SplitText !== "undefined") {
          gsap.registerPlugin(SplitText);
          this.split = SplitText.create(target, {
            type: "chars, words, lines",
          });

          if (this.split.chars?.length) {
            this.animation = gsap.from(this.split.chars, {
              x: 150,
              opacity: 0,
              duration: 0.7,
              stagger: 0.05,
              ease: "power4",
            });
          }
        } else {
          console.error(
            "SplitText is not defined. Make sure GSAP Club plugins are installed.",
          );
        }

        if (this.refreshAos()) {
          AOS.refresh();
        }
      } catch (e) {
        console.error("Error initializing SplitText:", e);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.split?.revert();
      this.animation?.kill();
    });
  }
}
