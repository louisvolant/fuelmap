import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "@/i18n";
import { SwitchCountryPrompt } from "./SwitchCountryPrompt";

// Bounding box centered on Claviere, Italy (6.75, 44.94)
const CLAVIERE_BOUNDS: [number, number, number, number] = [
  6.74, 44.93, 6.76, 44.95,
];
// Bounding box centered on Montgenèvre, France (6.72, 44.93)
const MONTGENEVRE_BOUNDS: [number, number, number, number] = [
  6.71, 44.92, 6.73, 44.94,
];

describe("SwitchCountryPrompt", () => {
  it("stays hidden below zoom 11", () => {
    render(
      <SwitchCountryPrompt
        bounds={CLAVIERE_BOUNDS}
        zoom={10.9}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("stays hidden when the center is inside the active country", () => {
    render(
      <SwitchCountryPrompt
        bounds={MONTGENEVRE_BOUNDS}
        zoom={12}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers to switch when entering another country at zoom >= 11", () => {
    const onSwitch = vi.fn();
    render(
      <SwitchCountryPrompt
        bounds={CLAVIERE_BOUNDS}
        zoom={11}
        activeCountry="FR"
        onSwitch={onSwitch}
      />,
    );
    const button = screen.getByRole("button", { name: /Italie/i });
    fireEvent.click(button);
    expect(onSwitch).toHaveBeenCalledWith("IT");
  });

  it("can be dismissed for the current detected country", () => {
    render(
      <SwitchCountryPrompt
        bounds={CLAVIERE_BOUNDS}
        zoom={12}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Fermer/i }));
    expect(screen.queryByRole("button", { name: /Italie/i })).not.toBeInTheDocument();
  });
});
