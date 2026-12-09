// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { fixtureRun } from "@/lib/contracts/fixtures";
import { useRunStore } from "@/lib/client/runStore";
import { listPlaybooks } from "@/lib/knowledge";
import { Lab } from "./Lab";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

describe("Data Lab", () => {
  it("renders all 32 models in six groups on the sample plan", () => {
    const { container } = render(<Lab playbooks={playbooks} />);
    expect(container.querySelectorAll("details[id^='lab-']").length).toBe(32);
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(6);
    expect(screen.getByText("Attendance prediction")).toBeTruthy();
    expect(screen.getByText("Incident pattern mining")).toBeTruthy();
  });

  it("recomputes the queue when counters change and switches data source", () => {
    useRunStore.setState({ plan: fixtureRun.plan });
    render(<Lab playbooks={playbooks} />);
    const counters = screen.getByLabelText("Counters") as HTMLInputElement;
    fireEvent.change(counters, { target: { value: "1" } });
    expect(screen.getByText("∞")).toBeTruthy();
    fireEvent.click(screen.getByText("Use my plan"));
    expect(screen.getByText("Showing your own plan.")).toBeTruthy();
  });
});
