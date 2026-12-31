import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type WorkspaceType = "usta" | "isveren";
const key = "saha-signup-workspace";
const valid = (value: unknown): value is WorkspaceType => value === "usta" || value === "isveren";
export function rememberWorkspaceType(target: string, type: WorkspaceType) {
  try { localStorage.setItem(key, JSON.stringify({ target: target.toLowerCase(), type, at: Date.now() })); } catch { /* optional storage */ }
}
export function clearWorkspaceIntent() { try { localStorage.removeItem(key); } catch { /* optional storage */ } }
function pendingType(email: string, provider?: string): WorkspaceType | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as { target?: string; type?: unknown; at?: number } | null;
    if (value && valid(value.type) && (value.target === email.toLowerCase() || (provider && value.target === `oauth:${provider}`))
      && typeof value.at === "number" && Date.now() >= value.at && Date.now() - value.at < 86_400_000) return value.type;
  } catch { /* optional storage */ }
  return undefined;
}
export function useWorkspaceType(ownerId?: string) {
  return useQuery({ queryKey: ["workspace-type", ownerId], enabled: Boolean(ownerId), staleTime: 60_000, refetchOnWindowFocus: "always", queryFn: async (): Promise<WorkspaceType> => {
    if (!ownerId) return "usta";
    const { data, error } = await supabase.from("workspace_preferences").select("workspace_type").eq("user_id", ownerId).maybeSingle();
    if (error) throw error;
    if (data && valid(data.workspace_type)) { clearWorkspaceIntent(); return data.workspace_type; }
    const { data: session } = await supabase.auth.getSession();
    const user = session.session?.user;
    if (!user || user.id !== ownerId) return "usta";
    const provider = typeof user.app_metadata.provider === "string" ? user.app_metadata.provider : undefined;
    const pending = pendingType(user.email ?? "", provider);
    const metadata = user.user_metadata.workspace_type;
    const selected = pending ?? (valid(metadata) ? metadata : undefined);
    if (!selected) return "usta";
    const result = await supabase.from("workspace_preferences").upsert({ user_id: ownerId, workspace_type: selected }, { onConflict: "user_id", ignoreDuplicates: true });
    if (result.error) throw result.error;
    clearWorkspaceIntent();
    return selected;
  } });
}
