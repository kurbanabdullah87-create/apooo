import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/core/Studio";
export const Route = createFileRoute("/_authenticated/atolye")({
  component: Workshop,
  validateSearch: (s: Record<string, unknown>) => ({ modul: Number(s.modul) || 0 }),
});
function Workshop() {
  const { modul } = Route.useSearch();
  return <Studio id={modul} />;
}
