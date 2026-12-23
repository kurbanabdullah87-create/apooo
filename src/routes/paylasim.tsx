import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { backend, tokenSchema, cardSchema } from "@/core/sharing";
import { formatTL } from "@/lib/finance";
import { toast } from "sonner";
export const Route = createFileRoute("/paylasim")({
  ssr: false,
  component: PublicCard,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
});
function PublicCard() {
  const [key, set] = useState(() => window.location.hash.slice(1)),
    [busy, wait] = useState(false);
  useEffect(() => {
    const update = () => set(window.location.hash.slice(1));
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const card = useQuery({
    queryKey: ["temporary-share", key],
    gcTime: 0,
    retry: false,
    refetchInterval: 30000,
    networkMode: "always",
    queryFn: async () => {
      const token = tokenSchema.parse(key);
      const { data, error } = await backend.rpc("workshop_open", { link: token });
      if (error) throw error;
      return cardSchema.parse(data);
    },
  });
  const info = card.data;
  async function rate(stars: number) {
    wait(true);
    try {
      const { data, error } = await backend.rpc("workshop_rate", { link: key, stars });
      if (error || data !== true) throw Error();
    } catch {
      toast.error("Yanıt kaydedilemedi");
    } finally {
      await card.refetch();
      wait(false);
    }
  }
  return (
    <main className="mx-auto max-w-lg p-5">
      <article className="mt-12 space-y-4 rounded-3xl border bg-card p-6 shadow-md">
        <span className="text-sm font-medium text-primary">Yevmiyelerim</span>
        {card.isLoading ? (
          <progress />
        ) : !info || card.isError || Date.parse(info.expires) <= Date.now() ? (
          <p>Bu bağlantı kullanılamıyor veya süresi doldu.</p>
        ) : (
          <>
            <h1 className="text-2xl font-bold break-words">{info.title}</h1>
            {info.kind === "job" ? (
              <>
                <p>{info.state}</p>
                {info.image && <img className="rounded-xl" src={info.image} alt={info.title} />}
                {info.balance != null && <p>Bakiye · {formatTL(info.balance)}</p>}
              </>
            ) : info.answered ? (
              <p>Yanıt alındı. Teşekkürler.</p>
            ) : (
              <>
                <p>Memnuniyetinizi 1 ile 5 arasında puanlayın. Bir kez yanıt verebilirsiniz.</p>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      className="min-h-11 min-w-11"
                      disabled={busy}
                      onClick={() => void rate(n)}
                    >
                      {n} ★
                    </Button>
                  ))}
                </div>
              </>
            )}
            <small>Son geçerlilik · {new Date(info.expires).toLocaleString("tr-TR")}</small>
          </>
        )}
      </article>
    </main>
  );
}
