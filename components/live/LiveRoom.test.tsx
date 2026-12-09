// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { useRunStore } from "@/lib/client/runStore";
import { listPlaybooks } from "@/lib/knowledge";
import { LiveRoom } from "./LiveRoom";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Live event page", () => {
  it("opens on the sample plan and runs an incident, options and an approved recovery", () => {
    render(<LiveRoom playbooks={playbooks} />);
    expect(screen.getAllByText("Sample").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Analyse impact"));
    expect(screen.getAllByText(/Recommended/).length).toBeGreaterThan(0);
    const approve = screen.getAllByText("Approve this recovery").find((b) => !(b as HTMLButtonElement).disabled)!;
    fireEvent.click(approve);
    expect(screen.getAllByText(/Recovery applied: plan is now version/).length).toBeGreaterThan(0);
    expect(screen.getByText("Tell the people affected")).toBeTruthy();
  });

  it("switches to the organiser's own plan and back", () => {
    useRunStore.setState({ plan: fixtureRun.plan });
    render(<LiveRoom playbooks={playbooks} />);
    expect(screen.getByText("Showing sample data. Try it with a real event of your own.")).toBeTruthy();
    fireEvent.click(screen.getByText("Use my plan"));
    expect(screen.getByText("Showing your own plan.")).toBeTruthy();
    fireEvent.click(screen.getByText("Back to sample data"));
    expect(screen.getByText("Use my plan")).toBeTruthy();
    useRunStore.setState({ plan: null });
  });
});
