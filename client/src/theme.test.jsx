// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider, ThemeToggle } from "./theme.jsx";

afterEach(() => { cleanup(); localStorage.clear(); delete document.documentElement.dataset.theme; });

it("remembers the last selected theme across mounts", () => {
  localStorage.setItem("kitefolio-theme", "light");
  const view = render(<ThemeProvider><ThemeToggle /></ThemeProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("kitefolio-theme")).toBe("dark");
  view.unmount();
  render(<ThemeProvider><ThemeToggle /></ThemeProvider>);
  expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeTruthy();
});
