import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "@/components/app/LegalDocumentPage";
import { APP_NAME } from "@/config/app";
export const Route = createFileRoute("/kullanim-sartlari")({
  head: () => ({ meta: [{ title: `Kullanıcı Sözleşmesi — ${APP_NAME}` }] }),
  component: () => <LegalDocumentPage documentKey="terms"/>,
});
