// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { listPlaybooks } from "@/lib/knowledge";
import { LiveRoom } from "./LiveRoom";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Live event page", () => {
  it("goes from the empty state to a sample incident, options and an approved recovery", () => {
    render(<LiveRoom playbooks={playbooks} />);
    expect(screen.getByText("No plan yet")).toBeTruthy();
    fireEvent.click(screen.getByText("Try with sample plan"));
    expect(screen.getAllByText("Sample").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Analyse impact"));
    expect(screen.getAllByText(/Recommended/).length).toBeGreaterThan(0);
    const approve = screen.getAllByText("Approve this recovery").find((b) => !(b as HTMLButtonElement).disabled)!;
    fireEvent.click(approve);
    expect(screen.getAllByText(/Recovery applied: plan is now version/).length).toBeGreaterThan(0);
    expect(screen.getByText("Tell the people affected")).toBeTruthy();
  });
});
