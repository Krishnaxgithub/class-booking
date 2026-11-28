import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/auth";
import Layout from "@/components/Layout";
import Alerts from "@/pages/Alerts";
import Classes from "@/pages/Classes";
import Sessions from "@/pages/Sessions";
import Classes from "@/pages/Classes";
import Sessions from "@/pages/Sessions";
import Dashboard from "@/pages/Dashboard";
import Placeholder from "@/pages/Placeholder";

export default function AppHome() {
  const { user } = useAuth();
  const staff = user?.role === "staff";
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={staff ? "dashboard" : "sessions"} replace />} />
        {staff && <Route path="dashboard" element={<Dashboard />} />}
        {staff && <Route path="alerts" element={<Alerts />} />}
        {staff && <Route path="classes" element={<Classes />} />}
        <Route path="sessions" element={<Sessions />} />
        <Route path="bookings" element={<Placeholder title="Bookings" />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
    </Routes>
  );
}
