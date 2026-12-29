import React from "react";
import ReactDOM from "react-dom/client";
import AppShell from "./AppShell.jsx";
import { ThemeProvider } from "./theme.jsx";
import "./styles.css";
import "./workspace.css";
import "./responsive-theme.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><ThemeProvider><AppShell /></ThemeProvider></React.StrictMode>,
);
