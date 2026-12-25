import { edgeJson, edgePreflight, isAllowedOrigin } from "../_shared/security.ts";

Deno.serve((request) => {
  if (!isAllowedOrigin(request)) return edgeJson(request, { error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return edgePreflight(request);
  return edgeJson(request, { error: "purchases_disabled" }, 410);
});
