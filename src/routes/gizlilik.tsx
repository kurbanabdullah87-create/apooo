import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "@/components/app/LegalDocumentPage";
import { APP_NAME } from "@/config/app";
export const Route = createFileRoute("/gizlilik")({
  head: () => ({ meta: [{ title: `Gizlilik ve KVKK — ${APP_NAME}` }, { name: "description", content: "Kişisel veri, çerez ve tercih bilgilendirmesi." }], links: [{ rel: "canonical", href: "https://workorapp.com/gizlilik" }] }),
  component: () => <LegalDocumentPage documentKey="privacy"/>,
});
