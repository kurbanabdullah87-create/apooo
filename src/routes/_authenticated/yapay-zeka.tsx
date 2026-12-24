import { createFileRoute } from "@tanstack/react-router";
import { AssistantChat } from "@/components/app/AssistantChat";
import { assistantQuestions, type AssistantQuestion } from "@/lib/assistant-insights";
import { pageHead } from "@/lib/work";

export const Route = createFileRoute("/_authenticated/yapay-zeka")({
  validateSearch: (search: Record<string, unknown>): { soru?: AssistantQuestion } => {
    const question = assistantQuestions.find((item) => item.id === search.soru);
    return question ? { soru: question.id } : {};
  },
  head: () => pageHead("Sohbet asistanı", "İş, cari ve finans kayıtlarıyla sohbet."),
  component: AiRoute,
});

function AiRoute() {
  return <AssistantChat initialQuestion={Route.useSearch().soru}/>;
}
