import { createContext, useContext, type ReactNode } from "react";
import type { LegalStatus, OptionalPurpose } from "@/lib/legal-consent";

export type LegalPreferences = {
  status: LegalStatus; userId: string; pendingRevocations: OptionalPurpose[];
  setPreference: (purpose: OptionalPurpose, enabled: boolean) => Promise<void>;
};
const Context = createContext<LegalPreferences | null>(null);
export function LegalPreferencesProvider({ value, children }: { value: LegalPreferences; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLegalPreferences() {
  const context = useContext(Context);
  if (!context) throw new Error("LegalPreferencesProvider required");
  return context;
}
