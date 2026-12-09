// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { useRunStore } from "@/lib/client/runStore";
import { Ops } from "./Ops";
import { useDecisions } from "./decisionStore";

afterEach(() => {
  cleanup();
  useRunStore.setState({ plan: null });
  useDecisions.setState({ logs: {} });
});

describe("Operations Desk", () => {
  it("renders all 13 tools on the sample plan and sample paperwork", () => {
    render(<Ops />);
    for (const t of ["Plan feasibility validator", "Data quality monitor", "Assumption auditor", "Risk-based contingency", "Priority reminders and bottlenecks", "Department briefings", "Change impact: who needs to know", "Contract obligations and risky clauses", "Meeting notes to actions", "Conflicting instructions detector", "Sponsor fulfilment monitor", "Decision log and recommendation tracker", "Handover report"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByText("Sample")).toBeTruthy();
    expect(screen.getAllByText(/Setup in Main stage ends at 08:50/).length).toBeGreaterThan(0);
    expect(screen.getByText("Cancellation penalty:")).toBeTruthy();
  });

  it("shows a clash and who to tell when an item moves", () => {
    render(<Ops />);
    fireEvent.change(screen.getByLabelText("Item to move"), { target: { value: "s5" } });
    fireEvent.change(screen.getByLabelText("New start"), { target: { value: "12:00" } });
    expect(screen.getByText(/Cultural competitions: prelims \(same space/)).toBeTruthy();
  });

  it("logs meeting decisions and puts them in the handover", () => {
    render(<Ops />);
    fireEvent.click(screen.getByText("Add to the decision log"));
    expect(screen.getByText("Added 2 to the decision log")).toBeTruthy();
    expect(useDecisions.getState().logs[fixtureRun.plan.id]).toHaveLength(2);
    expect(screen.getByText(/## Decisions taken/)).toBeTruthy();
  });

  it("logs a typed decision and tracks its outcome", () => {
    render(<Ops />);
    fireEvent.change(screen.getByLabelText("Decision"), { target: { value: "Chose Caterer B" } });
    fireEvent.click(screen.getByText("Log decision"));
    const select = screen.getByLabelText("Outcome of Chose Caterer B");
    fireEvent.change(select, { target: { value: "worked" } });
    expect(screen.getByText("100% worked")).toBeTruthy();
  });

  it("ticks sponsor deliverables", () => {
    render(<Ops />);
    const acme = screen.getByText("Acme Bank (title)").closest("fieldset")!;
    fireEvent.click(within(acme).getByLabelText("3 stage mentions"));
    expect(screen.getByText("8 owed")).toBeTruthy();
  });

  it("switches to the organiser's own plan and back", () => {
    useRunStore.setState({ plan: fixtureRun.plan });
    render(<Ops />);
    fireEvent.click(screen.getByText("Use my plan"));
    expect(screen.getByText("Showing your own plan.")).toBeTruthy();
    fireEvent.click(screen.getByText("Back to sample data"));
    expect(screen.getByText("Use my plan")).toBeTruthy();
  });
});
