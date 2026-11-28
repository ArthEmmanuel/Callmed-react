import { Redirect } from "expo-router";
import { useSession } from "../src/mobile/SessionContext";
import { userRole } from "../src/utils/user.js";

export default function IndexRoute() {
  const { user } = useSession();
  const role = userRole(user);
  return (
    <Redirect
      href={
        !user
          ? "/login"
          : role === "admin"
            ? "/admin"
            : role === "paciente" || role === "medico"
              ? "/(tabs)"
              : "/login"
      }
    />
  );
}
