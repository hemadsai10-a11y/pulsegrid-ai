import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "./index.css";
import App from "./App.jsx";
import { AuthProvider } from "./AuthContext.jsx";
import { GlossaryProvider } from "./components/Glossary.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <GlossaryProvider>
          <App />
        </GlossaryProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
