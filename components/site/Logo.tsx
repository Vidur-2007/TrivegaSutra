/** Bilingual logotype: Devanagari in saffron + tracked Latin in Space Mono (spec 01 §1). */
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className="inline-flex flex-col leading-none">
      <span lang="hi" className={`font-deva font-semibold text-workhorse ${size === "lg" ? "text-2xl" : "text-lg"}`}>
        त्रिवेग सूत्र
      </span>
      <span className={`font-mono tracking-[0.28em] text-ivory ${size === "lg" ? "text-xs" : "text-[0.625rem]"}`}>TRIVEGA SUTRA</span>
    </span>
  );
}
