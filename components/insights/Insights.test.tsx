// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { listPlaybooks } from "@/lib/knowledge";
import { Insights } from "./Insights";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Insights page", () => {
  it("shows the empty state, then the labelled sample dashboard", () => {
    render(<Insights playbooks={playbooks} />);
    expect(screen.getByText("No plan yet")).toBeTruthy();
    fireEvent.click(screen.getByText("View with sample plan"));
    expect(screen.getAllByText("Sample").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/In 2,000 simulated events/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Will it fit the budget?").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/drives most of the uncertainty/).length).toBeGreaterThan(0);
  });
});
