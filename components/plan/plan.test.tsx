import { describe, expect, it, beforeAll } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { makeFixtureRun } from "@/lib/contracts";
import { initialRunState, useRunStore } from "@/lib/client/runStore";
import { AgentRoom } from "./room/AgentRoom";
import { PlanView } from "./view/PlanView";
import { EventForm } from "./EventForm";

beforeAll(() => {
  // jsdom lacks these browser APIs used by charts/graphs/media queries.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, onchange: null, addListener() {}, removeListener() {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
  window.scrollTo = () => {};
});

describe("Agent Room and plan view (fixture run)", () => {
  it("renders objections turning green, health and the approved plan", () => {
    const { events, input } = makeFixtureRun();
    act(() => {
      useRunStore.setState({ ...initialRunState, status: "running", source: "mock", startedAt: Date.now() });
      for (const e of events) useRunStore.getState().apply(e);
    });

    render(<AgentRoom />);
    expect(screen.getByRole("heading", { name: "Agent Room" })).toBeInTheDocument();
    expect(screen.getAllByText("Fixed in round 2")).toHaveLength(3);
    expect(screen.getByText(/Health by round: 40 → 97/)).toBeInTheDocument();
    expect(screen.getByText(/'DJ night' 17:30–19:00 overlaps 'Prize distribution'/)).toBeInTheDocument();

    render(<PlanView input={input} />);
    expect(screen.getByText(/Approved ·/)).toBeInTheDocument();
    const tabs = screen.getByRole("tablist");
    expect(within(tabs).getAllByRole("tab").map((t) => t.textContent)).toEqual(["Schedule", "Budget", "Checklist", "Risks", "Quantities", "Accessibility", "Changes"]);
    expect(screen.getAllByText("Prize distribution").length).toBeGreaterThan(0);

    // Radix tabs activate on mousedown; check the Risks matrix and the Changes diff render.
    fireEvent.mouseDown(within(tabs).getByRole("tab", { name: "Risks" }), { button: 0 });
    expect(screen.getByRole("table")).toBeInTheDocument();
    fireEvent.mouseDown(within(tabs).getByRole("tab", { name: "Changes" }), { button: 0 });
    const plan = useRunStore.getState().plan!;
    if (plan.diff && plan.diff.changes.length > 0) expect(screen.queryByText("No changes between versions.")).toBeNull();
  });
});

describe("event form", () => {
  it("shows validation messages, then fills from a sample chip and submits", () => {
    let submitted: unknown = null;
    render(<EventForm running={false} onSubmit={(i) => (submitted = i)} />);
    fireEvent.click(screen.getByRole("button", { name: "Plan with three minds" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Please check \d+ fields/);
    expect(submitted).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /College fest · 500/ }));
    fireEvent.click(screen.getByRole("button", { name: "Plan with three minds" }));
    expect(submitted).toMatchObject({ eventType: "college_fest", guests: 500, budget: 200000, venueType: "outdoor", accessibility: { wheelchairUsers: 4, hearingSupport: true } });
  });
});

describe("what-if panel", () => {
  it("validates the new value before calling replan", async () => {
    const { WhatIf } = await import("./view/WhatIf");
    const { plan } = makeFixtureRun();
    act(() => useRunStore.setState({ ...initialRunState, status: "completed", plan }));
    render(<WhatIf />);
    expect(screen.getByRole("heading", { name: /What if/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: /Guest count/ }), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Re-plan" }));
    expect(screen.getByRole("alert")).toHaveTextContent("whole number of guests");
    fireEvent.click(screen.getByRole("radio", { name: "A vendor cancels" }));
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });
});

describe("exports", () => {
  it("builds a plain-text summary and renders the export toolbar", async () => {
    const { ExportBar, planSummary } = await import("./view/ExportBar");
    const { translate } = await import("@/lib/i18n");
    const { plan } = makeFixtureRun();
    const text = planSummary(plan, "en", (k, p) => translate("en", k, p));
    expect(text).toContain("500 guests");
    expect(text).toContain("Approved");
    expect(text).toContain("Next up:");
    render(<ExportBar plan={plan} />);
    const bar = screen.getByRole("toolbar", { name: "Export and share" });
    expect(within(bar).getByRole("button", { name: "Add to calendar (.ics)" })).toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "Checklist (CSV)" })).toBeInTheDocument();
  });
});

describe("describe it instead", () => {
  it("parses free text, fills and highlights fields, lists what is missing", async () => {
    const { vi } = await import("vitest");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ input: { guests: 120, budget: 60000 }, missing: ["date", "eventType"] }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    render(<EventForm running={false} onSubmit={() => {}} />);
    expect(screen.getByRole("button", { name: "Close description" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.change(screen.getByRole("textbox", { name: /Describe your event/ }), { target: { value: "Farewell for 120 students, 60k" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Fill the form" }));
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/parse", expect.objectContaining({ method: "POST" }));
    expect(await screen.findByText(/Filled 2 fields/)).toBeInTheDocument();
    expect(screen.getByText("Date, Event type")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Guests" })).toHaveAttribute("data-filled", "true");
    vi.unstubAllGlobals();
  });
});

describe("language switch after a run", () => {
  it("fetches the missing translation once and shows translated plan text", async () => {
    const { vi } = await import("vitest");
    const { useLangStore } = await import("@/lib/i18n");
    const { plan, input } = makeFixtureRun();
    const bare = { ...plan, translations: undefined };
    const s1 = plan.schedule[0];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ translations: { te: { [`schedule.${s1.id}.title`]: "తెలుగు శీర్షిక" } }, mode: "live" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    act(() => useRunStore.setState({ ...initialRunState, status: "completed", plan: bare }));
    act(() => useLangStore.setState({ lang: "te" }));
    render(<PlanView input={input} />);
    expect(await screen.findAllByText("తెలుగు శీర్షిక")).not.toHaveLength(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/translate", expect.anything());
    act(() => useLangStore.setState({ lang: "en" }));
    vi.unstubAllGlobals();
  });
});

describe("keyboard and announcements", () => {
  it("moves between plan tabs with arrow keys", async () => {
    const { waitFor } = await import("@testing-library/react");
    const { plan, input } = makeFixtureRun();
    act(() => useRunStore.setState({ ...initialRunState, status: "completed", plan }));
    render(<PlanView input={input} />);
    const tabs = screen.getByRole("tablist");
    const first = within(tabs).getByRole("tab", { name: "Schedule" });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: "ArrowRight" });
    await waitFor(() => expect(within(tabs).getByRole("tab", { name: "Budget" })).toHaveFocus());
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    await waitFor(() => expect(within(tabs).getByRole("tab", { name: "Changes" })).toHaveFocus());
  });

  it("announces run progress from a page-level live region", async () => {
    const { RunAnnouncer } = await import("./room/RunAnnouncer");
    const { events } = makeFixtureRun();
    act(() => {
      useRunStore.setState({ ...initialRunState, status: "running", source: "mock", startedAt: Date.now() });
      for (const e of events) useRunStore.getState().apply(e);
    });
    const { container } = render(<RunAnnouncer />);
    const live = container.querySelector("[aria-live='polite']");
    expect(live).toHaveTextContent(/Plan approved\. Health 97\./);
  });
});
