import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CUSTOMER_CREDIT_POLICIES, type CustomerCreditPolicy, type Expense, type Tx } from "@/lib/finance";
import { DEFAULT_TEMPLATES } from "@/lib/templates";
import { haptic } from "@/lib/haptic";
import { cachedRead, persistWrite } from "@/lib/offline";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { z, type ZodType } from "zod";

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  rating: number | null;
  notes: string | null;
  credit_limit: number;
  payment_due_days: number;
  is_blocked: boolean;
  credit_policy?: CustomerCreditPolicy;
  credit_allow_override?: boolean;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

export interface Template {
  id: string;
  title: string;
  body: string;
}

const cachedCustomerSchema = z.array(z.object({
  id: z.string(), name: z.string(), email: z.string().nullable(), phone: z.string().nullable(),
  address: z.string().nullable(), rating: z.number().nullable(), notes: z.string().nullable(),
  credit_limit: z.number(), payment_due_days: z.number(), is_blocked: z.boolean(),
  credit_policy: z.enum(CUSTOMER_CREDIT_POLICIES).optional(), credit_allow_override: z.boolean().optional(),
  latitude: z.number().nullable(), longitude: z.number().nullable(), created_at: z.string(),
}).passthrough()) as unknown as ZodType<Customer[]>;
const cachedTransactionSchema = z.array(z.object({
  id: z.string(), customer_id: z.string(), kind: z.enum(["debt", "payment"]), amount: z.number().finite(),
  material_cost: z.number().finite(), vat_rate: z.number().finite(), occurred_on: z.string(),
  description: z.string().nullable().optional(), method: z.string().nullable().optional(),
}).passthrough()) as unknown as ZodType<Tx[]>;
const cachedExpenseSchema = z.array(z.object({
  id: z.string(), category: z.enum(["yakit", "yemek", "hirdavat", "vergi", "diger"]), amount: z.number().finite(),
  occurred_on: z.string(), description: z.string().nullable().optional(), receipt_photo_url: z.string().nullable().optional(),
  job_record_id: z.string().nullable().optional(),
}).passthrough()) as unknown as ZodType<Expense[]>;

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
function isUnchangedSnapshot<T>(current: T[] | undefined, snapshot: T[]) {
  return current !== undefined && current.length === snapshot.length && current.every((row, index) => row === snapshot[index]);
}

export const useCustomers = (enabled = true) => {
  const qc = useQueryClient();
  const queryKey = ["customers"] as const;
  return useQuery({
    queryKey,
    enabled,
    networkMode: "always",
    retry: false,
    queryFn: ({ signal }) => cachedRead("customers", async (requestSignal) => check(await supabase.from("customers").select("*").order("name").abortSignal(requestSignal)) as Customer[], (rows, snapshot) => {
      if (isUnchangedSnapshot(qc.getQueryData<Customer[]>(queryKey), snapshot)) qc.setQueryData(queryKey, rows);
    }, signal, cachedCustomerSchema),
  });
};

export const useTransactions = (enabled = true) => {
  const profile = useBusinessProfile();
  const qc = useQueryClient();
  const scoped = profile.isUsta;
  const queryKey = scoped ? ["transactions", "profile", profile.activeProfileId] as const : ["transactions"] as const;
  return useQuery({
    queryKey,
    enabled: enabled && !profile.loading && (!scoped || Boolean(profile.activeProfileId)),
    networkMode: "always",
    retry: false,
    queryFn: ({ signal }) => cachedRead("transactions" + (scoped ? ":profile:" + profile.activeProfileId : ""), async (requestSignal) => {
      if (scoped && !profile.activeProfileId) return [];
      let query = supabase.from("transactions").select("*");
      if (scoped && profile.activeProfileId) query = query.eq("profile_id", profile.activeProfileId);
      const rows = check(await query.order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).abortSignal(requestSignal));
      return rows.map((r) => ({ ...r, amount: Number(r.amount), material_cost: Number(r.material_cost) })) as Tx[];
    }, (rows, snapshot) => {
      if (isUnchangedSnapshot(qc.getQueryData<Tx[]>(queryKey), snapshot)) qc.setQueryData(queryKey, rows);
    }, signal, cachedTransactionSchema),
  });
};

export const useExpenses = (enabled = true) => {
  const profile = useBusinessProfile();
  const qc = useQueryClient();
  const scoped = profile.isUsta;
  const queryKey = scoped ? ["expenses", "profile", profile.activeProfileId] as const : ["expenses"] as const;
  return useQuery({
    queryKey,
    enabled: enabled && !profile.loading && (!scoped || Boolean(profile.activeProfileId)),
    networkMode: "always",
    retry: false,
    queryFn: ({ signal }) => cachedRead("expenses" + (scoped ? ":profile:" + profile.activeProfileId : ""), async (requestSignal) => {
      if (scoped && !profile.activeProfileId) return [];
      let query = supabase.from("expenses").select("*");
      if (scoped && profile.activeProfileId) query = query.eq("profile_id", profile.activeProfileId);
      const rows = check(await query.order("occurred_on", { ascending: false }).abortSignal(requestSignal));
      return rows.map((r) => ({ ...r, amount: Number(r.amount) })) as Expense[];
    }, (rows, snapshot) => {
      if (isUnchangedSnapshot(qc.getQueryData<Expense[]>(queryKey), snapshot)) qc.setQueryData(queryKey, rows);
    }, signal, cachedExpenseSchema),
  });
};

export const useTemplates = () =>
  useQuery({
    queryKey: ["templates"],
    queryFn: async () => {
      const rows = check(await supabase.from("message_templates").select("id,title,body").order("created_at")) as Template[];
      return [...rows, ...DEFAULT_TEMPLATES.flatMap((template, index) =>
        rows.some((row) => row.title === template.title) ? [] : [{ ...template, id: `default:${index}` }])];
    },
  });

type Table = "customers" | "transactions" | "expenses" | "message_templates";
const KEY: Record<Table, string> = {
  customers: "customers",
  transactions: "transactions",
  expenses: "expenses",
  message_templates: "templates",
};

export function useUpsert(table: Table, options: { insertOnly?: boolean } = {}) {
  const profile = useBusinessProfile();
  return useMutation({
    networkMode: "always",
    mutationFn: async (row: Record<string, unknown>) => {
      const { id, ...rest } = row;
      if ((table === "transactions" || table === "expenses") && profile.isUsta && (!profile.activeProfileId || profile.activeProfile?.is_archived)) throw new Error("Finans kaydı için etkin bir usta profili seçin.");
      const defaultTemplate = table === "message_templates" && typeof id === "string" && id.startsWith("default:");
      const action = options.insertOnly || !id || defaultTemplate ? "insert" : "update";
      const wasOnline = navigator.onLine;
      const { synced } = await persistWrite(table, action, { ...rest, ...(action === "insert" && profile.isUsta && profile.activeProfileId && (table === "transactions" || table === "expenses") ? { profile_id: profile.activeProfileId } : {}), id: defaultTemplate ? crypto.randomUUID() : id ?? crypto.randomUUID() });
      return { synced, wasOnline };
    },
    onSuccess: ({ synced, wasOnline }) => {
      haptic();
      if (synced) toast.success("Kaydedildi.");
      else toast.info(wasOnline ? "Bağlantı sorunu; kayıt cihazda bekliyor, bağlantı gelince gönderilecek." : "Bağlantı yok; kayıt cihazda bekliyor, bağlantı gelince gönderilecek.");
    },
    onError: (e: Error) => toast.error("Kaydedilemedi: " + e.message),
  });
}

type DeleteTarget = Table | "equipment" | "shopping";
/** Removes from view immediately, commits delete after 5s unless "Geri Al" is pressed. */
export function useUndoableDelete(target: DeleteTarget) {
  const qc = useQueryClient();
  const profile = useBusinessProfile();
  // Ekipman ve alınacaklar work_records tablosunda "kind" olarak saklanır.
  const isWork = target === "equipment" || target === "shopping";
  const isProfileScoped = isWork || target === "transactions" || target === "expenses";
  const table = isWork ? "work_records" : target;
  return (id: string, label = "Kayıt silindi") => {
    haptic([10, 30, 10]);
    const key = profile.isUsta && profile.activeProfileId && isProfileScoped
      ? [isWork ? "work" : KEY[target], ...(isWork ? [target] : []), "profile", profile.activeProfileId]
      : isWork ? ["work", target] : [KEY[target]];
    const prev = qc.getQueryData<{ id: string }[]>(key);
    qc.setQueryData<{ id: string }[]>(key, (old) => old?.filter((r) => r.id !== id));
    let undone = false;
    const timer = setTimeout(async () => {
      if (undone) return;
      let error: { message: string } | null = null;
      try { await persistWrite(table, "delete", { id, ...(isWork ? { kind: target } : {}), ...(profile.isUsta && profile.activeProfileId && isProfileScoped ? { profile_id: profile.activeProfileId } : {}) }); } catch (e) { error = { message: e instanceof Error ? e.message : "Silinemedi" }; }
      if (error) {
        toast.error("Silinemedi: " + error.message);
        if (prev) qc.setQueryData(key, prev);
      }
      if (error) qc.invalidateQueries({ queryKey: key });
    }, 5000);
    toast(label, {
      duration: 5000,
      action: {
        label: "Geri Al",
        onClick: () => {
          undone = true;
          clearTimeout(timer);
          if (prev) qc.setQueryData(key, prev);
          haptic();
        },
      },
    });
  };
}
