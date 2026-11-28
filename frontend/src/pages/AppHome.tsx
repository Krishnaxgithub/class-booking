import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/auth";
import Layout from "@/components/Layout";
import Alerts from "@/pages/Alerts";
import Classes from "@/pages/Classes";
import Sessions from "@/pages/Sessions";
import Bookings from "@/pages/Bookings";
import Members from "@/pages/Members";
import Dashboard from "@/pages/Dashboard";

export default function AppHome() {
  const { user } = useAuth();
  const staff = user?.role === "staff";
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={staff ? "dashboard" : "sessions"} replace />} />
        {staff && <Route path="dashboard" element={<Dashboard />} />}
        {staff && <Route path="alerts" element={<Alerts />} />}
        {staff && <Route path="members" element={<Members />} />}
        {staff && <Route path="classes" element={<Classes />} />}
        <Route path="sessions" element={<Sessions />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
    </Routes>
  );
}
