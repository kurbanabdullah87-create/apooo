// Satın alma kaldırıldı. Eski istemciler yeni satın alma doğrulaması başlatamaz.
Deno.serve(() => new Response(JSON.stringify({ error: "purchases_disabled" }), {
  status: 410,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
}));
