import { ExternalAiKeys } from "@/components/app/ExternalAiKeys";
import { createFileRoute } from "@tanstack/react-router";
import { AiOrbitalHub } from "@/components/app/AiOrbitalHub";
import { pageHead } from "@/lib/work";

export const Route = createFileRoute("/_authenticated/yapay-zeka")({
  head: () => pageHead("Yapay Zeka Merkezi", "İş ve finans verileriniz için açıklanabilir uygulama içi asistan."),
  component: AiRoute,
});

function AiRoute() { return <div className="space-y-3"><p className="text-xs text-muted-foreground">Yapay zekâ yanıtları hatalı olabilir; finansal, hukuki, vergi veya sağlık tavsiyesi değildir.</p><AiOrbitalHub /><ExternalAiKeys /></div>; }
