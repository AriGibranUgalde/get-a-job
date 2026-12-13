export const STEPS = ["cv", "profile", "results"] as const;
export type Step = (typeof STEPS)[number];

const HASH: Record<Step, string> = { cv: "", profile: "#perfil", results: "#vacantes" };

export const urlOf = (step: Step, pathname: string) => `${pathname}${HASH[step]}`;

export function screenAt(hash: string, hasResults: boolean): Step {
  const step = STEPS.find((name) => HASH[name] === hash) ?? "cv";
  return step === "results" && !hasResults ? "profile" : step;
}
