import { createFileRoute } from "@tanstack/react-router";
import { AiOrbitalHub } from "@/components/app/AiOrbitalHub";
import { pageHead } from "@/lib/work";
import { Disclaimer } from "@/components/app/Disclaimer";

export const Route = createFileRoute("/_authenticated/yapay-zeka")({
  head: () => pageHead("Yapay Zeka Merkezi", "İş ve finans verileriniz için açıklanabilir uygulama içi asistan."),
  component: AiRoute,
});

function AiRoute() { return <div className="space-y-3"><Disclaimer /><AiOrbitalHub /></div>; }
