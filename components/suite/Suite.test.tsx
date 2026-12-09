// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { listPlaybooks } from "@/lib/knowledge";
import { Suite } from "./Suite";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Event Intelligence Suite", () => {
  it("renders all 24 tools on the sample plan", () => {
    render(<Suite playbooks={playbooks} />);
    fireEvent.click(screen.getByText("Explore with sample plan"));
    expect(screen.getByText("Event readiness score")).toBeTruthy();
    expect(screen.getByText("24")).toBeTruthy();
    expect(screen.getAllByText(/Lunch/).length).toBeGreaterThan(0);
  });
});
