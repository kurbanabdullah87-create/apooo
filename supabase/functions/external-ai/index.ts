import { handleAssistant } from "../gemini-assistant/handler.ts";
Deno.serve(async (request) => {
  try { return await handleAssistant(request, "api"); }
  catch { return new Response(JSON.stringify({ error: "service_unavailable" }), { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }); }
});
