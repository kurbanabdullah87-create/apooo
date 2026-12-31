import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

const settingsSchema = z.object({
  external: z.object({ google: z.boolean().optional(), apple: z.boolean().optional() }),
});

export function useAuthProviders() {
  return useQuery({
    queryKey: ["auth-provider-availability"],
    enabled: typeof window !== "undefined",
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const base = import.meta.env["VITE_SUPABASE_URL"];
      const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      if (!base || !key) throw new Error("auth_settings_unavailable");
      const url = new URL("/auth/v1/settings", base);
      const target = import.meta.env["VITE_CLOUDFLARE_GATEWAY"] === "true"
        ? `/__supabase${url.pathname}` : url.toString();
      const response = await fetch(target, { headers: { apikey: key }, signal });
      if (!response.ok) throw new Error("auth_settings_unavailable");
      return settingsSchema.parse(await response.json()).external;
    },
  });
}
