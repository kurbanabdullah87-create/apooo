import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/gizlilik-politikasi")({
  beforeLoad: () => { throw redirect({ to: "/gizlilik" }); },
});
