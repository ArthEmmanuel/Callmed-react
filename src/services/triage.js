import { apiRequest } from "../api.js";

export async function getTriageConversations() {
  const conversations = await apiRequest("/triagem/conversas");
  if (!Array.isArray(conversations)) {
    throw new Error("A API retornou um histórico de triagem inválido.");
  }
  return conversations;
}

export function startTriageConversation() {
  return apiRequest("/triagem/conversas", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function sendTriageMessage(conversationId, message, clientMessageId) {
  return apiRequest(
    `/triagem/conversas/${encodeURIComponent(conversationId)}/mensagens`,
    {
      method: "POST",
      body: JSON.stringify({ mensagem: message, clientMessageId }),
    },
  );
}
