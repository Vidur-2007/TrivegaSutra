"use client";

/** Suite tools 9–11: vendors. */
import Link from "next/link";
import { useState } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import * as I from "@/lib/intel";
import { formatINR } from "@/lib/client/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuoteReader } from "./SuiteExtras";
import { Hint, Section, Tool, fieldLabel, num, selectClass } from "./ui";

const SAMPLE_VENDORS: I.Vendor[] = [
  { name: "Vendor A", price: 90000, onTimePct: 70, cancellations: 2, jobs: 12, rating: 3.8 },
  { name: "Vendor B", price: 98000, onTimePct: 97, cancellations: 0, jobs: 15, rating: 4.6 },
];

/** "Vendor C", "Vendor D", … for the next row. */
const newVendor = (count: number): I.Vendor => ({ name: `Vendor ${String.fromCharCode(65 + count)}`, price: 0, onTimePct: 90, cancellations: 0, jobs: 1, rating: 4 });

export function VendorTools({ plan, pb }: { plan: Plan; pb: Playbook }) {
  const [vendors, setVendors] = useState<I.Vendor[]>(SAMPLE_VENDORS);
  const [quoteCat, setQuoteCat] = useState("Catering");
  const [quote, setQuote] = useState(110000);

  const scored = I.scoreVendors(vendors);
  const neg = I.negotiate(plan, pb, quoteCat, quote);
  const updateVendor = (index: number, patch: Partial<I.Vendor>) => setVendors((all) => all.map((v, j) => (j === index ? { ...v, ...patch } : v)));

  return (
    <Section title="Vendors">
      <Tool n={9} title="Vendor trust and reliability score" tag="your data">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left">
              <th scope="col">Vendor</th>
              <th scope="col">Price ₹</th>
              <th scope="col">On time %</th>
              <th scope="col">Cancels / jobs</th>
              <th scope="col">Rating</th>
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {vendors.map((v, i) => (
              <tr key={i} className="border-t border-border">
                {(["name", "price", "onTimePct"] as const).map((k) => (
                  <td key={k}>
                    <input aria-label={`${k} of vendor ${i + 1}`} className="w-full bg-transparent" value={String(v[k])} onChange={(e) => updateVendor(i, { [k]: k === "name" ? e.target.value : num(e.target.value) })} />
                  </td>
                ))}
                <td>
                  <input aria-label={`cancellations of vendor ${i + 1}`} className="w-8 bg-transparent" value={v.cancellations} onChange={(e) => updateVendor(i, { cancellations: num(e.target.value) })} />/{v.jobs}
                </td>
                <td>
                  <input aria-label={`rating of vendor ${i + 1}`} className="w-10 bg-transparent" value={v.rating} onChange={(e) => updateVendor(i, { rating: num(e.target.value) })} />
                </td>
                <td className="font-mono">{scored.find((x) => x.name === v.name)?.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Button variant="outline" className="h-9" onClick={() => setVendors((all) => [...all, newVendor(all.length)])}>
          Add vendor
        </Button>
        <p>
          Best: <b>{scored[0]?.name}</b> (reliability {scored[0]?.reliability} %). Score = 45 % reliability + 25 % rating + 30 % price.
        </p>
      </Tool>

      <Tool n={10} title="Smart vendor negotiator">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={fieldLabel} htmlFor="sx-qc">Category</label>
            <select id="sx-qc" value={quoteCat} onChange={(e) => setQuoteCat(e.target.value)} className={selectClass}>
              {plan.budget.lines.map((l) => (
                <option key={l.id}>{l.category}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={fieldLabel} htmlFor="sx-q">Quote (₹)</label>
            <Input id="sx-q" type="number" value={quote} onChange={(e) => setQuote(num(e.target.value))} className="h-10" />
          </div>
        </div>
        {neg ? (
          <>
            <p>
              {neg.abovePct > 0 ? `⚠ ${neg.abovePct} % above target` : "✓ Within target"} · target {formatINR(neg.target)} · maximum {formatINR(neg.max)}
            </p>
            <p className="rounded-md bg-muted p-2">{neg.message}</p>
            <Hint>{neg.basis}.</Hint>
          </>
        ) : (
          <p>No playbook range for this category.</p>
        )}
        <QuoteReader
          categories={plan.budget.lines.map((l) => l.category)}
          onUse={(category, amount) => {
            if (category) setQuoteCat(category);
            setQuote(amount);
          }}
        />
      </Tool>

      <Tool n={11} title="Smart resource reallocation and live recovery" tag="see /live">
        <p>
          When a vendor cancels or runs late on the day, the recovery engine finds the affected items, tasks and people, builds options (shift, compress, backup vendor from contingency), checks each with the 24 rule checks, and updates the plan you approve.
        </p>
        <Button asChild className="h-10">
          <Link href="/live">Open live recovery</Link>
        </Button>
      </Tool>
    </Section>
  );
}
