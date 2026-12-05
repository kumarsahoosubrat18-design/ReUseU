import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import { ReUseProvider } from "./hooks/useReUse";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ReUseProvider>
        <App />
      </ReUseProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
