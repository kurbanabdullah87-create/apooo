import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/kasa")({
  beforeLoad: () => { throw redirect({ to: "/banka", replace: true }); },
});
