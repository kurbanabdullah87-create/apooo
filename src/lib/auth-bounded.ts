import { supabase } from "@/integrations/supabase/client";

export async function getAuthenticatedUserWithin(timeoutMs = 5_000) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const { data } = await supabase.auth.getSession();
    return data.session?.user ?? null;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      supabase.auth.getUser().then(({ data }) => data.user ?? null),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), timeoutMs); }),
    ]);
    return result;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
