import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/kullanim-kosullari")({
  beforeLoad: () => { throw redirect({ to: "/kullanim-sartlari" }); },
});
