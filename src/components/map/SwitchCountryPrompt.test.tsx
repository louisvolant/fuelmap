import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "@/i18n";
import { SwitchCountryPrompt } from "./SwitchCountryPrompt";

// Bounding box centered on Claviere, Italy (6.755, 44.938)
const CLAVIERE_BOUNDS: [number, number, number, number] = [
  6.745, 44.928, 6.765, 44.948,
];
// Bounding box centered on Montgenèvre, France (6.72, 44.93)
const MONTGENEVRE_BOUNDS: [number, number, number, number] = [
  6.71, 44.92, 6.73, 44.94,
];

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const prefetchSpy = vi
    .spyOn(client, "prefetchQuery")
    .mockResolvedValue(undefined);
  return {
    prefetchSpy,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

describe("SwitchCountryPrompt", () => {
  it("stays hidden below zoom 11", () => {
    const { prefetchSpy } = renderWithQuery(
      <SwitchCountryPrompt
        bounds={CLAVIERE_BOUNDS}
        zoom={10.9}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(prefetchSpy).not.toHaveBeenCalled();
  });

  it("stays hidden when the center is inside the active country", () => {
    renderWithQuery(
      <SwitchCountryPrompt
        bounds={MONTGENEVRE_BOUNDS}
        zoom={12}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("prefetches and offers to switch when entering another country at zoom >= 11", async () => {
    const onSwitch = vi.fn();
    const { prefetchSpy } = renderWithQuery(
      <SwitchCountryPrompt
        bounds={CLAVIERE_BOUNDS}
        zoom={11}
        activeCountry="FR"
        onSwitch={onSwitch}
      />,
    );
    const button = await screen.findByRole("button", { name: /Italie/i });
    expect(prefetchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ["stations", "IT"] }),
    );
    fireEvent.click(button);
    expect(onSwitch).toHaveBeenCalledWith("IT");
  });

  it("can be dismissed for the current detected country", async () => {
    renderWithQuery(
      <SwitchCountryPrompt
        bounds={CLAVIERE_BOUNDS}
        zoom={12}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Fermer/i }));
    expect(
      screen.queryByRole("button", { name: /Italie/i }),
    ).not.toBeInTheDocument();
  });
});
