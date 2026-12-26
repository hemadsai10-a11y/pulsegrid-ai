import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { homeFor } from "./api";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Command from "./pages/Command";
import Scanner from "./pages/Scanner";
import Violations from "./pages/Violations";
import Analytics from "./pages/Analytics";
import Owner from "./pages/Owner";

function Protected({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/command"
          element={
            <Protected roles={["police", "planner"]}>
              <Command />
            </Protected>
          }
        />
        <Route
          path="/scanner"
          element={
            <Protected roles={["police"]}>
              <Scanner />
            </Protected>
          }
        />
        <Route
          path="/violations"
          element={
            <Protected>
              <Violations />
            </Protected>
          }
        />
        <Route
          path="/analytics"
          element={
            <Protected roles={["police", "planner"]}>
              <Analytics />
            </Protected>
          }
        />
        <Route
          path="/owner"
          element={
            <Protected roles={["owner"]}>
              <Owner />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
