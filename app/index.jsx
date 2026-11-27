import { Redirect } from "expo-router";
import { useSession } from "../src/mobile/SessionContext";

export default function IndexRoute() {
  const { user } = useSession();
  return <Redirect href={user ? "/(tabs)" : "/login"} />;
}
