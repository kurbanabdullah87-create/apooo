import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/hesap-silme")({
  component: () => <Navigate to="/hesap-sil" replace />,
});
