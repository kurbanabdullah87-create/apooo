import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type WorkspaceRolesResult = {
  data: { role: string }[] | null;
  error: { message: string } | null;
};

// Share the same server-verified role lookup between the route guard and UI.
export const workspaceRolesQuery = (userId: string) => queryOptions<WorkspaceRolesResult>({
  queryKey: ["workspace-roles", userId],
  staleTime: (query) => query.state.data?.error ? 0 : 60_000,
  retry: false,
  queryFn: async ({ signal }) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(abort, 3_000);
    try {
      const { data, error } = await supabase.from("user_roles").select("role")
        .eq("user_id", userId).abortSignal(controller.signal);
      return { data, error };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
  },
});
