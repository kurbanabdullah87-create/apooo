// Turnstile site keys are public. The matching secret stays in Supabase Auth.
export const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || "0x4AAAAAAGXa1J2P_OR4O1Ru";
