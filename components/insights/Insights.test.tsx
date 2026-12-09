// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { useRunStore } from "@/lib/client/runStore";
import { listPlaybooks } from "@/lib/knowledge";
import { Insights } from "./Insights";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Insights page", () => {
  it("shows the labelled sample dashboard by default, with a link to plan a real event", () => {
    render(<Insights playbooks={playbooks} />);
    expect(screen.getByText("Plan a real event").closest("a")?.getAttribute("href")).toBe("/plan");
    expect(screen.queryByText("Use my plan")).toBeNull();
    expect(screen.getAllByText("Sample").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/In 2,000 simulated events/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Will it fit the budget?").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/drives most of the uncertainty/).length).toBeGreaterThan(0);
  });

  it("switches to the organiser's own plan and back", () => {
    useRunStore.setState({ plan: fixtureRun.plan });
    render(<Insights playbooks={playbooks} />);
    expect(screen.getByText("Showing sample data. Try it with a real event of your own.")).toBeTruthy();
    fireEvent.click(screen.getByText("Use my plan"));
    expect(screen.getByText("Showing your own plan.")).toBeTruthy();
    fireEvent.click(screen.getByText("Back to sample data"));
    expect(screen.getByText("Use my plan")).toBeTruthy();
    useRunStore.setState({ plan: null });
  });
});
