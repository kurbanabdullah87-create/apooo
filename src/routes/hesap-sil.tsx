import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/hesap-sil")({
  component: () => <Navigate to="/hesap-silme" replace />,
});
