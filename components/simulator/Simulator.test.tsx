// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { listPlaybooks } from "@/lib/knowledge";
import { Simulator } from "./Simulator";

const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));

beforeAll(() => {
  // jsdom has neither; the charts measure their box and the page reads the reduced-motion setting.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, onchange: null, addListener() {}, removeListener() {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

describe("What-if simulator", () => {
  it("renders the controls and a fit verdict without any network call", () => {
    render(<Simulator playbooks={playbooks} />);
    expect(screen.getByRole("heading", { level: 1, name: "Instant what-if simulator" })).toBeTruthy();
    expect(screen.getAllByLabelText("Guests")).toHaveLength(2); // slider and number box
    expect(screen.getByLabelText("Budget (₹)")).toBeTruthy();
    expect(screen.queryByText("Fits") ?? screen.queryByText(/^Short by/)).toBeTruthy();
  });

  it("flags a shortfall for a tiny budget and fits a generous one", () => {
    render(<Simulator playbooks={playbooks} />);
    const budget = screen.getByLabelText("Budget (₹)");
    fireEvent.change(budget, { target: { value: "1000" } });
    expect(screen.getByText(/^Short by/)).toBeTruthy();
    fireEvent.change(budget, { target: { value: "50000000" } });
    expect(screen.getByText("Fits")).toBeTruthy();
  });

  it("clamps the guest count to the supported range", () => {
    render(<Simulator playbooks={playbooks} />);
    const guests = screen.getByRole("spinbutton", { name: "Guests" }) as HTMLInputElement;
    fireEvent.change(guests, { target: { value: "99999" } });
    expect(guests.value).toBe("3000");
  });
});
