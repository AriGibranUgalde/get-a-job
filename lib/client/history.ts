export const STEPS = ["cv", "profile", "results"] as const;
export type Step = (typeof STEPS)[number] | "home";

export function screenAt(state: unknown, hasResults: boolean): Step {
  const screen = (state as { screen?: unknown } | null | undefined)?.screen;
  const step = STEPS.find((name) => name === screen) ?? "home";
  return step === "results" && !hasResults ? "profile" : step;
}
