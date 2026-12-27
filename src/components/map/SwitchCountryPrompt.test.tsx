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
// Bounding box centered on Barcelona, Spain (2.17, 41.39) — bulk source
const BARCELONA_BOUNDS: [number, number, number, number] = [
  2.16, 41.38, 2.18, 41.4,
];

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const prefetchSpy = vi
    .spyOn(client, "prefetchQuery")
    .mockResolvedValue(undefined);
  return {
    client,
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

  it("prefetches quantized area sources and offers to switch at zoom >= 11", async () => {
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
      expect.objectContaining({
        queryKey: ["stations-area", "IT", expect.any(String)],
      }),
    );
    fireEvent.click(button);
    expect(onSwitch).toHaveBeenCalledWith("IT");
  });

  it("does not silently prefetch bulk sources like Spain", async () => {
    const { prefetchSpy } = renderWithQuery(
      <SwitchCountryPrompt
        bounds={BARCELONA_BOUNDS}
        zoom={12}
        activeCountry="FR"
        onSwitch={vi.fn()}
      />,
    );
    expect(
      await screen.findByRole("button", { name: /Espagne/i }),
    ).toBeVisible();
    expect(prefetchSpy).not.toHaveBeenCalled();
  });

  it("resets dismissal after returning to the active country", async () => {
    const { client, rerender } = renderWithQuery(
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

    // Return to France.
    rerender(
      <QueryClientProvider client={client}>
        <SwitchCountryPrompt
          bounds={MONTGENEVRE_BOUNDS}
          zoom={12}
          activeCountry="FR"
          onSwitch={vi.fn()}
        />
      </QueryClientProvider>,
    );
    expect(
      screen.queryByRole("button", { name: /Italie/i }),
    ).not.toBeInTheDocument();

    // Cross back into Italy: prompt must reappear.
    rerender(
      <QueryClientProvider client={client}>
        <SwitchCountryPrompt
          bounds={CLAVIERE_BOUNDS}
          zoom={12}
          activeCountry="FR"
          onSwitch={vi.fn()}
        />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("button", { name: /Italie/i }),
    ).toBeVisible();
  });
});
