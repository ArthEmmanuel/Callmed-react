import { Redirect } from "expo-router";
import AdminDashboard from "../src/mobile/AdminDashboard";
import { useSession } from "../src/mobile/SessionContext";
import { userRole } from "../src/utils/user.js";

export default function AdminRoute() {
  const { user, loading } = useSession();
  if (loading) return null;
  if (!user) return <Redirect href="/login" />;
  if (userRole(user) !== "admin") {
    return (
      <Redirect
        href={
          userRole(user) === "paciente" || userRole(user) === "medico"
            ? "/(tabs)"
            : "/login"
        }
      />
    );
  }
  return <AdminDashboard />;
}
