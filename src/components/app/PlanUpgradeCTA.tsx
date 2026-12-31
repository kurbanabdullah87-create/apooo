import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PlanUpgradeCTA({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return <Button
    asChild
    size={compact ? "sm" : "default"}
    className={`plan-upgrade-glow group gap-2 font-semibold shadow-md shadow-primary/15 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/20 ${className}`}
  >
    <Link to="/premium">
      <Sparkles className="size-4" />
      Erişim bilgisini göster
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </Link>
  </Button>;
}
