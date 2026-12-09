/**
 * Design tokens (spec 01 §1). Colours used as text are checked for WCAG 2.2 AA (≥ 4.5:1)
 * against the background they sit on. Contrast ratios below were computed with the WCAG
 * relative-luminance formula.
 *
 * | token                  | hex      | on navy #0E1424 | on ivory #F5F2EA |
 * |------------------------|----------|-----------------|------------------|
 * | ink                    | #121726  | —               | 16.0 : 1         |
 * | muted (on ivory)       | #5A6273  | —               | 5.5 : 1          |
 * | mutedOnNavy            | #A3ABBD  | 8.0 : 1         | —                |
 * | mastermind (brand)     | #6E7BFF  | 5.2 : 1         | use text variant |
 * | mastermindInk          | #4451D6  | —               | 5.5 : 1          |
 * | workhorse (brand)      | #F2A33A  | 8.8 : 1         | use text variant |
 * | workhorseInk           | #8F5300  | —               | 5.5 : 1          |
 * | devil (brand, borders) | #E5484D  | 4.7 : 1         | use text variant |
 * | devilOnNavy            | #F0686D  | 6.0 : 1         | —                |
 * | devilInk               | #B4232A  | —               | 5.8 : 1          |
 * | approved (brand)       | #2FB67C  | 7.1 : 1         | use text variant |
 * | approvedInk            | #18774F  | —               | 5.0 : 1          |
 *
 * Colour is never the only signal: every agent/status colour is paired with an icon and a label.
 */
export const tokens = {
  navy: "#0E1424",
  ivory: "#F5F2EA",
  ink: "#121726",
  muted: "#5A6273",
  mutedOnNavy: "#A3ABBD",
  paperBorder: "#E3DED2",
  mastermind: "#6E7BFF",
  mastermindInk: "#4451D6",
  workhorse: "#F2A33A",
  workhorseInk: "#8F5300",
  devil: "#E5484D",
  devilOnNavy: "#F0686D",
  devilInk: "#B4232A",
  approved: "#2FB67C",
  approvedInk: "#18774F",
  ease: [0.16, 1, 0.3, 1] as const,
} as const;

/** Distinguishable categorical palette for the budget donut (the table is the accessible alternative). */
export const chartPalette = ["#6E7BFF", "#F2A33A", "#2FB67C", "#E5484D", "#3FA7D6", "#B07CF2", "#D9B44A", "#7C8597", "#E07BB5", "#4FC1B0"];

export type AgentKey = "mastermind" | "workhorse" | "devils_advocate";

export const agentColor: Record<AgentKey, { brand: string; onNavy: string; ink: string }> = {
  mastermind: { brand: tokens.mastermind, onNavy: tokens.mastermind, ink: tokens.mastermindInk },
  workhorse: { brand: tokens.workhorse, onNavy: tokens.workhorse, ink: tokens.workhorseInk },
  devils_advocate: { brand: tokens.devil, onNavy: tokens.devilOnNavy, ink: tokens.devilInk },
};
