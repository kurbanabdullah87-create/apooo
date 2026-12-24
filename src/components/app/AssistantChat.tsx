import { useEffect, useRef, useState, type FormEvent } from "react";
import { Copy, Flag, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { VoiceCommandButton } from "@/components/app/VoiceCommandButton";
import { useMe } from "@/hooks/use-me";
import { useCustomers, useExpenses, useTransactions, useUpsert } from "@/lib/data";
import { EXPENSE_LABELS, formatTL, todayISO } from "@/lib/finance";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useMembers } from "@/lib/job-fields";
import { useRecords, useSaveRecord } from "@/lib/work";
import { isJobRequest, jobDraft } from "@/core/assistant";
import { assistantDailyLimit, replyFor, useAssistantCloud, type AssistantAction } from "@/lib/assistant-engine";
import { assistantQuestions, financeAssistantInsights, type AssistantInsight, type AssistantQuestion } from "@/lib/assistant-insights";
import { classifyCommand, normalizeCommand, parseAssistantEntry, type AssistantEntryDraft, type AssistantScope } from "@/lib/assistant-planning";
import { AssistantReport } from "@/components/app/AssistantReport";

type Message = { id: string; role: "user" | "assistant"; text: string; table?: AssistantInsight["table"]; action?: AssistantAction; scope?: AssistantScope };
type Request = { id: string; question: string; scope: AssistantScope; localOnly: boolean };
const selectClass = "min-h-11 rounded-xl border bg-background px-2";
function startMessages(): Message[] {
  return [{ id: "welcome", role: "assistant", text: "İş, cari ve gider kayıtlarınla ilgili bir soru sorabilir veya bir kayıt taslağı hazırlayabilirsin." }];
}

function loadMessages(key: string): Message[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (Array.isArray(stored)) return stored.filter((item): item is Message =>
      item && typeof item.id === "string" && typeof item.text === "string" && ["user", "assistant"].includes(item.role)).slice(-60);
  } catch { /* The current session can still use chat. */ }
  return startMessages();
}

export function AssistantChat({ initialQuestion }: { initialQuestion?: AssistantQuestion | undefined }) {
  const me = useMe();
  const profile = useBusinessProfile();
  if (!me.data?.id || profile.loading) return <div className="shimmer-skeleton h-28 rounded-xl" aria-label="Asistan yükleniyor"/>;
  const key = "saha.assistant.chat:" + me.data.id + ":" + (profile.activeProfileId ?? "team");
  return <ChatSession key={key} storageKey={key} userId={me.data.id} initialQuestion={initialQuestion}/>;
}

function ChatSession({ storageKey, userId, initialQuestion }: { storageKey: string; userId: string; initialQuestion?: AssistantQuestion | undefined }) {
  const [messages, setMessages] = useState(() => loadMessages(storageKey));
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<Request | null>(null);
  const [entry, setEntry] = useState<AssistantEntryDraft | null>(null);
  const [editing, setEditing] = useState(false);
  const [reviewConsent, setReviewConsent] = useState(false);
  const [payrollDraft, setPayrollDraft] = useState<{ id: string; name: string; amount: number } | null>(null);
  const [workplaceId, setWorkplaceId] = useState("");
  const [report, setReport] = useState<{ text: string; scope: AssistantScope } | null>(null);
  const requestId = useRef<string | null>(null);
  const started = useRef<string | null>(null);
  const initialSeen = useRef<AssistantQuestion | undefined>(undefined);
  const end = useRef<HTMLDivElement>(null);
  const cloud = useAssistantCloud(userId);
  const customers = useCustomers();
  const transactions = useTransactions();
  const expenses = useExpenses();
  const jobs = useRecords("job");
  const payroll = useRecords("payroll", pending?.scope === "work");
  const equipment = useRecords("equipment", pending?.scope === "equipment");
  const maintenance = useRecords("maintenance", pending?.scope === "equipment");
  const attendance = useRecords("attendance", pending?.scope === "attendance");
  const appointments = useRecords("appointment", pending?.scope === "attendance" || pending?.scope === "work");
  const workplaces = useRecords("workplace", Boolean(payrollDraft));
  const members = useMembers();
  const savePayroll = useSaveRecord("payroll");
  const saveExpense = useUpsert("expenses", { insertOnly: true });
  const savePayment = useUpsert("transactions", { insertOnly: true });
  const saving = saveExpense.isPending || savePayment.isPending;
  const savingEntry = useRef<string | null>(null);
  const financeQueries = [customers, transactions, expenses, jobs];
  const insights = financeAssistantInsights({
    day: todayISO(), transactions: transactions.data ?? [], expenses: expenses.data ?? [],
    customers: customers.data ?? [], jobs: jobs.data ?? [],
  });

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-60))); } catch { /* Storage is optional. */ }
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, storageKey]);
  useEffect(() => () => { requestId.current = null; }, []);

  const send = (role: Message["role"], text: string, extras: Partial<Pick<Message, "table" | "action" | "scope">> = {}) =>
    setMessages((history) => [...history.slice(-59), { id: crypto.randomUUID(), role, text, ...extras }]);

  function askChip(id: AssistantQuestion) {
    const question = assistantQuestions.find((item) => item.id === id);
    if (!question || pending || financeQueries.some((query) => query.isLoading)) return;
    send("user", question.label);
    if (financeQueries.some((query) => query.isError)) { send("assistant", "Gerekli kayıtlar okunamadı. Bağlantıyı kontrol edip tekrar deneyin."); return; }
    const insight = insights[id];
    send("assistant", insight.text, { table: insight.table });
  }

  useEffect(() => {
    if (!initialQuestion) { initialSeen.current = undefined; return; }
    if (initialSeen.current === initialQuestion || financeQueries.some((query) => query.isLoading)) return;
    initialSeen.current = initialQuestion;
    askChip(initialQuestion);
  });

  useEffect(() => {
    if (!pending || started.current === pending.id) return;
    const scoped = pending.scope === "work" ? [jobs, payroll, appointments, customers]
      : pending.scope === "equipment" ? [equipment, maintenance]
      : pending.scope === "attendance" ? [attendance, appointments, jobs]
      : [customers, transactions, expenses];
    if (scoped.some((query) => query.isLoading || query.fetchStatus === "fetching" && !query.data)) return;
    started.current = pending.id;
    if (scoped.some((query) => query.isError)) {
      send("assistant", "Bu bölümün kayıtları yüklenemedi. Hiçbir kayıt değiştirilmedi.");
      setPending(null);
      return;
    }
    const data = {
      jobs: jobs.data ?? [], payroll: payroll.data ?? [], equipment: equipment.data ?? [],
      maintenance: maintenance.data ?? [], attendance: attendance.data ?? [], appointments: appointments.data ?? [],
      customers: customers.data, transactions: transactions.data, expenses: expenses.data,
    };
    const answer = replyFor(pending.scope, pending.question, data);
    if (answer.action?.event === "saha-request-job-form") answer.action.draft = jobDraft(pending.question, data.customers ?? [], todayISO());
    void (async () => {
      const canSummarize = !pending.localOnly && !answer.action && !isJobRequest(pending.question);
      const remote = canSummarize ? await cloud.summarize(pending.scope, data) : null;
      if (requestId.current !== pending.id) return;
      send("assistant", remote || answer.text, { scope: pending.scope, ...(answer.action ? { action: answer.action } : {}) });
      requestId.current = null;
      setPending(null);
    })();
  });

  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim().slice(0, 600);
    if (!question || pending || requestId.current) return;
    setInput("");
    send("user", question);
    const predefined = assistantQuestions.find((item) => normalizeCommand(item.label).replace(/[?!.]/g, "") === normalizeCommand(question).replace(/[?!.]/g, ""));
    if (predefined) {
      if (financeQueries.some((query) => query.isLoading || query.isError)) send("assistant", "Gerekli kayıtlar henüz hazır değil. Tekrar deneyin.");
      else send("assistant", insights[predefined.id].text, { table: insights[predefined.id].table });
      return;
    }
    const payrollAmount = /(\d+(?:[.,]\d{1,2})?)\s*(?:₺|tl|lira)/i.exec(question);
    if (payrollAmount && /yevmiye\s+(?:yaz|ekle)/i.test(question)) {
      const matched = (members ?? []).find((member) => normalizeCommand(question).includes(normalizeCommand(member.username)));
      const amount = Number(payrollAmount[1]?.replace(",", "."));
      if (!matched || !Number.isFinite(amount) || amount <= 0) { send("assistant", "Çalışan adı veya tutar doğrulanamadı."); return; }
      setPayrollDraft({ id: matched.id, name: matched.username, amount });
      setWorkplaceId("");
      send("assistant", "Yevmiye taslağı hazır. İşyerini seçip onaylayın.");
      return;
    }
    const parsed = parseAssistantEntry(question, customers.data ?? [], todayISO());
    if (parsed) {
      if (entry || saving) { send("assistant", "Önce açık taslağı kaydedin veya kapatın."); return; }
      setEntry(parsed);
      setEditing(false);
      send("assistant", "Taslak hazır. Bilgileri kontrol edip kaydedebilirsin.");
      return;
    }
    const id = crypto.randomUUID();
    requestId.current = id;
    setPending({ id, question, scope: classifyCommand(question), localOnly: !cloud.enabled });
  }

  async function confirmEntry() {
    if (!entry || saving || savingEntry.current) return;
    if (!(entry.amount > 0) || !Number.isFinite(entry.amount) || entry.amount > 1_000_000_000_000
      || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || !Number.isFinite(Date.parse(entry.date))) {
      toast.error("Tutarı ve tarihi kontrol edin."); return;
    }
    if (entry.kind === "payment" && !customers.data?.some((customer) => customer.id === entry.customerId)) {
      toast.error("Bir müşteri seçin."); return;
    }
    if (entry.kind === "expense" && entry.amount > 500) {
      toast.error("500 ₺ üzerindeki gideri fiş fotoğrafıyla Giderler ekranından kaydedin."); return;
    }
    const id = crypto.randomUUID();
    savingEntry.current = id;
    try {
      const result = entry.kind === "expense"
        ? await saveExpense.mutateAsync({ id, amount: entry.amount, occurred_on: entry.date, category: entry.category, description: entry.description })
        : await savePayment.mutateAsync({ id, kind: "payment", customer_id: entry.customerId, amount: entry.amount, occurred_on: entry.date, description: entry.description, method: null, material_cost: 0, vat_rate: 0 });
      setEntry(null);
      setEditing(false);
      send("assistant", result.synced ? "Kaydedildi." : "Kayıt cihazda bekliyor, bağlantı gelince gönderilecek.");
    } catch { /* The existing mutation shows the save error and keeps the draft. */ }
    finally { savingEntry.current = null; }
  }

  function openAction(action: AssistantAction) {
    if (action.draft) {
      try {
        sessionStorage.setItem("saha.workflow-draft", JSON.stringify(action.draft));
        window.dispatchEvent(new Event("saha-request-job-form"));
      } catch { toast.error("Taslak aktarılamadı."); }
      return;
    }
    window.dispatchEvent(new CustomEvent("saha-navigate", { detail: action.route }));
    const eventName = action.event;
    if (eventName) window.setTimeout(() => window.dispatchEvent(new Event(eventName)), 80);
  }

  const patch = (fields: Partial<AssistantEntryDraft>) => { setEntry((draft) => draft ? { ...draft, ...fields } : draft); };
  return <main className="mx-auto max-w-4xl space-y-4 pb-5">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div><h1 className="text-2xl font-bold">Asistan</h1><p className="text-xs text-muted-foreground">{cloud.enabled && cloud.online ? "Gemini özet modu · " + cloud.calls + "/" + assistantDailyLimit : "Yerel mod"}</p></div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => {
          if (cloud.enabled) { cloud.cancel(); cloud.setEnabled(false); }
          else if (cloud.granted) cloud.setEnabled(true);
          else setReviewConsent(true);
        }}>{cloud.enabled ? "Yerel moda geç" : "Gemini özeti"}</Button>
        {cloud.granted && <Button type="button" variant="ghost" onClick={() => void cloud.setConsent(false)}>Gemini iznini kaldır</Button>}
        <Button type="button" variant="outline" disabled={saving} onClick={() => {
          requestId.current = null; cloud.cancel(); setPending(null); setEntry(null); setPayrollDraft(null); setInput(""); setMessages(startMessages());
        }}>Yeni sohbet</Button>
      </div>
    </header>
    {reviewConsent && <section className="space-y-2 rounded-xl border bg-card p-3">
      <p className="text-sm">Gemini’ye yalnızca anonim sayısal özet gönderilir. Mesaj metni, müşteri adı, telefon ve IBAN gönderilmez.</p>
      <div className="flex gap-2"><Button type="button" onClick={() => void cloud.setConsent(true).then((ok) => { if (ok) setReviewConsent(false); })}>Onayla</Button>
        <Button type="button" variant="outline" onClick={() => setReviewConsent(false)}>Vazgeç</Button></div>
    </section>}
    <div className="flex flex-wrap gap-2" aria-label="Önerilen sorular">
      {assistantQuestions.map((item) => <Button key={item.id} type="button" size="sm" variant="outline" disabled={Boolean(pending) || financeQueries.some((query) => query.isLoading)} onClick={() => askChip(item.id)}>{item.label}</Button>)}
    </div>
    <div role="log" aria-label="Sohbet" className="max-h-[56dvh] space-y-3 overflow-y-auto rounded-2xl border bg-card p-3 sm:p-4">
      {messages.map((message) => (
        <article key={message.id} className={"max-w-[90%] space-y-2 rounded-xl px-3 py-2 text-sm " + (message.role === "user" ? "ml-auto bg-primary/15" : "mr-auto border bg-background")}>
          <h2 className="sr-only">{message.role === "user" ? "Sen" : "Asistan"}</h2>
          <MessageText text={message.text}/>
          {message.table && <table className="w-full table-fixed text-xs">
            <caption className="sr-only">{message.table.label}</caption><tbody className="divide-y">
              {message.table.rows.map(([label, amount], index) => <tr key={label + ":" + index}><th scope="row" className="break-words py-1 pr-2 text-left font-medium">{label}</th><td className="py-1 text-right font-bold tabular-nums">{amount}</td></tr>)}
            </tbody>
          </table>}
          {message.action && <Button type="button" size="sm" variant="outline" onClick={() => { if (message.action) openAction(message.action); }}>{message.action.label}</Button>}
          {message.role === "assistant" && <div className="flex items-center gap-2 border-t pt-1">
            <p className="flex-1 text-[11px] text-muted-foreground">Yapay zekâ yanıtları hatalı olabilir.</p>
            {message.id !== "welcome" && <Button type="button" variant="ghost" size="icon" aria-label="Yanıtı bildir" onClick={() => {
              const index = messages.findIndex((item) => item.id === message.id);
              const question = messages.slice(0, index).reverse().find((item) => item.role === "user");
              setReport({ text: message.text, scope: message.scope ?? classifyCommand(question?.text ?? "") });
            }}><Flag className="size-3.5"/></Button>}
            <Button type="button" variant="ghost" size="icon" aria-label="Mesajı kopyala" onClick={() => void navigator.clipboard.writeText(message.text).then(() => toast.success("Kopyalandı.")).catch(() => toast.error("Kopyalanamadı."))}><Copy className="size-3.5"/></Button>
          </div>}
        </article>
      ))}
      {pending && <p className="text-sm text-muted-foreground" role="status">Asistan yazıyor…</p>}
      <div ref={end}/>
    </div>
    {report && <AssistantReport text={report.text} scope={report.scope} userId={userId} onClose={() => setReport(null)}/>}
    {entry && <section className="space-y-3 rounded-xl border bg-card p-3" aria-label="Kayıt taslağı">
      <h2 className="font-semibold">{entry.kind === "payment" ? "Tahsilat taslağı" : "Gider taslağı"}</h2>
      <p className="text-sm">{formatTL(entry.amount)} · {entry.date}</p>
      {entry.kind === "payment" ? <label className="grid gap-1 text-sm">Müşteri
        <select className={selectClass} value={entry.customerId} onChange={(event) => patch({ customerId: event.target.value })}>
          <option value="">Müşteri seçin</option>
          {[...(customers.data ?? [])].sort((a,b) => Number(entry.matches.includes(b.id)) - Number(entry.matches.includes(a.id))).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
        </select></label> : <p className="text-sm text-muted-foreground">{EXPENSE_LABELS[entry.category]}</p>}
      {editing && <div className="grid gap-2 sm:grid-cols-2">
        <Input aria-label="Tutar" type="number" min="0.01" step="0.01" value={entry.amount} onChange={(event) => patch({ amount: Number(event.target.value) })}/>
        <Input aria-label="Tarih" type="date" value={entry.date} onChange={(event) => patch({ date: event.target.value })}/>
        {entry.kind === "expense" && <select aria-label="Gider kategorisi" className={selectClass} value={entry.category} onChange={(event) => patch({ category: event.target.value as AssistantEntryDraft["category"] })}>
          {Object.entries(EXPENSE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>}
        <Input aria-label="Açıklama" maxLength={500} value={entry.description} onChange={(event) => patch({ description: event.target.value })}/>
      </div>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void confirmEntry()} disabled={saving || entry.kind === "payment" && !entry.customerId}>Kaydet</Button>
        <Button type="button" variant="outline" onClick={() => setEditing((value) => !value)} disabled={saving}>Düzenle</Button>
        <Button type="button" variant="ghost" onClick={() => { setEntry(null); setEditing(false); }} disabled={saving}>Vazgeç</Button>
      </div>
    </section>}
    {payrollDraft && <section className="space-y-2 rounded-xl border bg-card p-3" aria-label="Yevmiye taslağı">
      <p>{payrollDraft.name} · {formatTL(payrollDraft.amount)}</p>
      <select aria-label="İşyeri" className={selectClass} value={workplaceId} onChange={(event) => setWorkplaceId(event.target.value)}>
        <option value="">İşyeri seç</option>{(workplaces.data ?? []).map((row) => <option value={row.id} key={row.id}>{String(row.payload.name)}</option>)}
      </select>
      <div className="flex gap-2"><Button type="button" disabled={!workplaceId || savePayroll.isPending} onClick={() => {
        const workplace = workplaces.data?.find((row) => row.id === workplaceId);
        if (!workplace || savePayroll.isPending) return;
        savePayroll.mutate({ owner_id: payrollDraft.id, payload: {
          date: todayISO(), days: 1, status: "Tam gün", multiplier: 1, rate: payrollDraft.amount,
          currency: String(workplace.payload.currency ?? "TRY"), workplace_id: workplace.id, workplace_name: String(workplace.payload.name ?? ""),
        } }, { onSuccess: () => setPayrollDraft(null) });
      }}>Kaydet</Button><Button type="button" variant="ghost" disabled={savePayroll.isPending} onClick={() => setPayrollDraft(null)}>Vazgeç</Button></div>
    </section>}
    <form onSubmit={ask} className="sticky bottom-1 flex items-end gap-2 rounded-2xl border bg-card p-2">
      <Textarea aria-label="Mesaj" placeholder="Bir soru yaz" rows={1} maxLength={600} value={input} onChange={(event) => setInput(event.target.value)}/>
      <VoiceCommandButton onSearch={setInput} onTranscript={(value) => setInput(value.slice(0, 600))}/>
      <Button type="submit" disabled={!input.trim() || Boolean(pending)} aria-label="Gönder"><Send className="size-4"/></Button>
    </form>
  </main>;
}

function MessageText({ text }: { text: string }) {
  return <div className="space-y-1 break-words whitespace-pre-wrap">
    {text.split("\n").map((line, index) => {
      const bullet = /^\s*[-*•]\s+/.test(line);
      const content = line.replace(/^\s*[-*•]\s+/, "").split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) =>
        part.startsWith("**") && part.endsWith("**") ? <strong key={partIndex}>{part.slice(2, -2)}</strong> : part);
      return bullet ? <p key={index} className="pl-2"><span aria-hidden="true">• </span>{content}</p> : <p key={index}>{content}</p>;
    })}
  </div>;
}
