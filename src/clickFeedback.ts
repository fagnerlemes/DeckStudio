/** Decorative acknowledgement only: never delays execution or represents app state. */
export function clickFeedback(button: HTMLButtonElement) {
  const glow = button.parentElement?.querySelector<HTMLElement>(".click-glow");
  if (!glow) return;
  glow.getAnimations().forEach((animation) => animation.cancel());
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  glow.animate(
    reduced
      ? [{ opacity: 0.65 }, { opacity: 0 }]
      : [
          { opacity: 0.85, transform: "scale(1)" },
          { opacity: 0.45, transform: "scale(1.035)", offset: 0.25 },
          { opacity: 0, transform: "scale(1.06)" },
        ],
    { duration: reduced ? 220 : 2000, easing: "ease-out" },
  );
}
