import { createFileRoute } from "@tanstack/react-router";
import { AiOrbitalHub } from "@/components/app/AiOrbitalHub";
import { pageHead } from "@/lib/work";

export const Route = createFileRoute("/_authenticated/yapay-zeka")({
  head: () => pageHead("Yapay Zeka Merkezi", "İş ve finans verileriniz için açıklanabilir uygulama içi asistan."),
  component: AiOrbitalHub,
});
