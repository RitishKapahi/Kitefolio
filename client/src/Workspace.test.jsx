// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Workspace from "./Workspace.jsx";
import { ThemeProvider } from "./theme.jsx";

function renderWorkspace() {
  return render(<ThemeProvider><Workspace onBack={() => {}} onAccount={() => {}} /></ThemeProvider>);
}

vi.mock("./api.js", () => ({ searchMarket: async () => ({ mode: "demo", results: [] }), fetchStockQuote: async (_market, stock) => stock, loadQuotes: async (market) => ({ market, mode: "demo", quotes: [{ symbol: market === "IN" ? "ABC" : "AAPL", name: "Example", price: 100, change: 1, source: "demo" }] }), loadDashboard: async () => ({
  summary: { availableMargin: 1000 },
  holdings: [{ symbol: "ABC", name: "Example", quantity: 2, average: 80, last: 100 }],
  positions: [], watchlist: [{ symbol: "ABC", name: "Example", price: 100, change: 1 }],
}) }));
afterEach(() => { cleanup(); localStorage.clear(); });

it("searches the watchlist and records a paper order", async () => {
  renderWorkspace();
  const search = await screen.findByLabelText("Search stocks");
  fireEvent.change(search, { target: { value: "missing" } });
  expect(search.value).toBe("missing");
  fireEvent.change(search, { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: /ABC/ }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm paper buy" }));
  await screen.findByText("Paper order completed.");
  fireEvent.click(screen.getByRole("button", { name: "Orders" }));
  expect(screen.getByText("Paper order history")).toBeTruthy();
  await waitFor(() => expect(JSON.parse(localStorage.getItem("kitefolio-paper-v1")).cash).toBe(900));
});

it("switches to a separate US paper portfolio", async () => {
  renderWorkspace();
  await screen.findByLabelText("Search stocks");
  fireEvent.click(screen.getByRole("button", { name: "US" }));
  await screen.findByText("Watchlist · US");
  expect(screen.getAllByText("$10,000")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Paper trading" }));
  expect(screen.getByText("Place a paper order")).toBeTruthy();
});
