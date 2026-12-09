/**
 * Quantities (spec 02 §2.1). Every number is a planning estimate from playbook rules of thumb,
 * rounded up, and each one states its rule in `notes`.
 */
import type { ComputeQuantities } from "@/lib/contracts";
import { hoursPerDay, mealsPerDay } from "./util";

/** round up, tolerating float noise (0.1 × 3 = 0.30000000000000004), never −0 */
const up = (x: number) => Math.max(0, Math.ceil(x - 1e-9)) + 0;
const n = (x: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(x);

export const computeQuantities: ComputeQuantities = (input, playbook) => {
  const { guests, days } = input;
  const hDay = hoursPerDay(input);
  const hours = hDay * days;
  const mealsDay = mealsPerDay(playbook, hDay);
  const meals = mealsDay * days;
  const wastage = playbook.wastageBuffer ?? 0.1;

  const foodPortions = up(guests * meals * (1 + wastage));
  const waterRaw = up(guests * playbook.waterLitresPerPersonPerHour * hours);
  const waterLitres = Math.max(waterRaw, guests * days);
  const accessibleSeats = input.accessibility.wheelchairUsers + Math.ceil(guests * 0.01);
  const seated = up(guests * playbook.seatedRatio);
  const chairs = seated + accessibleSeats;
  const tables = Math.ceil(chairs / playbook.seatsPerTable);
  const volunteers = Math.max(2, Math.ceil(guests / playbook.guestsPerVolunteer));
  const firstAidKits = Math.max(1, Math.ceil(guests / 250));
  const dustbins = Math.max(1, Math.ceil(guests / 50));

  const src = "planning estimate (rule of thumb, not an official standard)";
  const notes = [
    `Food portions ${n(foodPortions)} = ${n(guests)} guests × ${meals} meal${meals === 1 ? "" : "s"} (${mealsDay}/day for ${n(hDay)} h × ${days} day${days === 1 ? "" : "s"}) × ${n(1 + wastage)} wastage buffer, rounded up — ${src}`,
    `Water ${n(waterLitres)} L = ${n(guests)} × ${n(playbook.waterLitresPerPersonPerHour)} L per person per hour × ${n(hours)} h${waterLitres > waterRaw ? `, raised to the minimum of 1 L per guest per day` : ""} — ${src}`,
    `Chairs ${n(chairs)} = ${n(guests)} × ${Math.round(playbook.seatedRatio * 100)}% seated (${n(seated)}) + ${accessibleSeats} accessible seats — ${src}`,
    `Tables ${n(tables)} = ${n(chairs)} chairs ÷ ${playbook.seatsPerTable} seats per table, rounded up — ${src}`,
    `Volunteers ${n(volunteers)} = ${n(guests)} ÷ ${n(playbook.guestsPerVolunteer)} guests per volunteer, rounded up, minimum 2 — ${src}`,
    `First-aid kits ${firstAidKits} = 1 per 250 guests, minimum 1 — ${src}`,
    `Dustbins ${dustbins} = 1 per 50 guests — ${src}`,
    `Accessible seats ${accessibleSeats} = ${input.accessibility.wheelchairUsers} wheelchair user${input.accessibility.wheelchairUsers === 1 ? "" : "s"} + 1% of guests (${Math.ceil(guests * 0.01)}) — ${src}`,
  ];

  return { foodPortions, waterLitres, chairs, tables, volunteers, firstAidKits, dustbins, accessibleSeats, notes };
};
