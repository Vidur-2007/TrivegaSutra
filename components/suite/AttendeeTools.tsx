"use client";

/** Suite tools 12–15: attendees. */
import { useState } from "react";
import type { Plan } from "@/lib/contracts";
import * as I from "@/lib/intel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CheckInDesk, CompanionReminders } from "./SuiteExtras";
import { Hint, Section, Tool, fieldLabel } from "./ui";

/** Each space's programme items, for a per-attendee day. */
function daysBySpace(plan: Plan): [string, string][] {
  const spaces = [...new Set(plan.schedule.map((s) => s.space))];
  return spaces.map((space) => [
    space,
    plan.schedule
      .filter((s) => s.space === space && s.kind !== "setup" && s.kind !== "teardown")
      .map((s) => `${s.start} ${s.title}`)
      .join(" · "),
  ]);
}

export function AttendeeTools({ plan }: { plan: Plan }) {
  const [question, setQuestion] = useState("When is lunch?");
  const [feedback, setFeedback] = useState("");
  const answers = I.concierge(plan, question);
  const senti = I.sentiment(feedback);

  return (
    <Section title="Attendees">
      <Tool n={12} title="AI event concierge (answers from the plan only)">
        <label className={fieldLabel} htmlFor="sx-ask">Ask about the event</label>
        <Input id="sx-ask" value={question} onChange={(e) => setQuestion(e.target.value)} className="h-10" />
        <ul className="list-disc pl-5">
          {answers.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <Hint>Matches your words against the schedule and quantities, so it cannot make things up.</Hint>
      </Tool>

      <Tool n={13} title="Personalised event companion">
        <p>Each attendee&apos;s day, by space. Share a space&apos;s slots as their personal schedule:</p>
        <ul>
          {daysBySpace(plan).map(([space, slots]) => (
            <li key={space}>
              <b>{space}</b>: {slots}
            </li>
          ))}
        </ul>
        <CompanionReminders plan={plan} />
        <Hint>Reminders work in any calendar app. Navigation inside the venue needs a venue map, which the plan does not have.</Hint>
      </Tool>

      <Tool n={14} title="Attendee sentiment radar" tag="paste feedback">
        <Textarea aria-label="Feedback, one comment per line" placeholder={"One comment per line, e.g.\nLunch queue was too long\nGreat DJ night"} value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={4} />
        {senti.total > 0 && (
          <>
            <p>
              {senti.total} comments · {senti.positive} positive · {senti.negative} negative
            </p>
            <ul>
              {senti.topics.map((t) => (
                <li key={t.topic}>
                  {t.topic}: {t.mentions} ({t.negative} negative)
                </li>
              ))}
            </ul>
            {senti.alerts.map((a) => (
              <p key={a} className="text-[#B4282D]">⚠ {a}</p>
            ))}
          </>
        )}
        <Hint>Keyword-based (English, a few Hindi and Telugu words), not a trained model.</Hint>
      </Tool>

      <Tool n={15} title="Smart check-in" tag="guest codes">
        <CheckInDesk plan={plan} />
        <Hint>Counters and expected wait are in CrowdFlow (04).</Hint>
      </Tool>
    </Section>
  );
}
