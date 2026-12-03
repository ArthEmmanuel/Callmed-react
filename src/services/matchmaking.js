import { apiRequest } from "../api.js";
import { buildMatchmakingPayload } from "./matchmakingPayload.js";

export async function findProfessionals(parameters) {
  const payload = buildMatchmakingPayload(parameters);
  return apiRequest("/matchmaking", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
