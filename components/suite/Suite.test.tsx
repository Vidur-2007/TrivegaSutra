// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { useRunStore } from "@/lib/client/runStore";
import { listPlaybooks } from "@/lib/knowledge";
import { Suite } from "./Suite";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Event Intelligence Suite", () => {
  it("renders all 24 tools on the sample plan", () => {
    render(<Suite playbooks={playbooks} />);
    expect(screen.getByText("Event readiness score")).toBeTruthy();
    expect(screen.getByText("24")).toBeTruthy();
    expect(screen.getAllByText(/Lunch/).length).toBeGreaterThan(0);
  });

  it("switches to the organiser's own plan and back", () => {
    useRunStore.setState({ plan: fixtureRun.plan });
    render(<Suite playbooks={playbooks} />);
    expect(screen.getByText("Showing sample data. Try it with a real event of your own.")).toBeTruthy();
    fireEvent.click(screen.getByText("Use my plan"));
    expect(screen.getByText("Showing your own plan.")).toBeTruthy();
    fireEvent.click(screen.getByText("Back to sample data"));
    expect(screen.getByText("Use my plan")).toBeTruthy();
    useRunStore.setState({ plan: null });
  });
});
