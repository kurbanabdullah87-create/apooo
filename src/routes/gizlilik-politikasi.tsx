import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/gizlilik-politikasi")({
  component: () => <Navigate to="/gizlilik" replace />,
});
