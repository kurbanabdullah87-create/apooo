import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizeUsername, USERNAME_RE } from "@/lib/username";

const apprenticeSchema = z.object({
  username: z.string().trim().min(3).max(64).transform(normalizeUsername).refine((value) => USERNAME_RE.test(value), "Kullanıcı adı geçersiz."),
  password: z.string().min(12, "Şifre en az 12 karakter olmalı.").max(128),
  name: z.string().trim().min(2).max(100),
}).strict();

export async function createApprentice(input: { data: unknown }): Promise<{ id: string }> {
  const parsed = apprenticeSchema.safeParse(input.data);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message === "Kullanıcı adı geçersiz." ? "Kullanıcı adı 3–24 harf, rakam veya . _ - içermeli." : "Adı, kullanıcı adını ve en az 12 karakterli şifreyi kontrol edin.");
  const data = parsed.data;
  const { data: result, error } = await supabase.functions.invoke<{ id?: string; error?: string }>("create-apprentice", { body: data });
  let code = result?.error;
  if (error && "context" in error && error.context instanceof Response) {
    try { code = (await error.context.clone().json() as { error?: string }).error; } catch { /* Non-JSON response. */ }
  }
  if (error || !result?.id) {
    const messages: Record<string, string> = {
      username_taken: "Bu kullanıcı adı zaten kullanılıyor. Başka bir ad seçin.",
      password_rejected: "Şifre güvenlik kontrolünden geçmedi. Daha uzun ve benzersiz bir şifre seçin.",
      invalid_username: "Kullanıcı adı 3–24 harf, rakam veya . _ - içermeli.",
      invalid_input: "Adı ve en az 12 karakterli şifreyi kontrol edin.",
      usta_required: "Çırak hesabını yalnız usta oluşturabilir.",
      workspace_owner_required: "Bu işlemi çalışma alanının sahibi yapabilir.",
      unauthorized: "Oturumunuz yenilenmeli. Çıkış yapıp tekrar giriş yapın.",
      rate_limited: "Çok fazla deneme yapıldı. Daha sonra tekrar deneyin.",
      team_not_found: "Usta çalışma alanı bulunamadı. Ayarlarınızı kontrol edin.",
      team_assignment_failed: "Çırak çalışma alanına eklenemedi. Tekrar deneyin.",
    };
    throw new Error((code && messages[code]) || "Çırak hesabı oluşturulamadı. Bağlantınızı kontrol edip yeniden deneyin.");
  }
  return { id: result.id };
}

const memberSchema = z.object({ id: z.string().uuid(), name: z.string(), username: z.string(), enabled: z.boolean().default(true) });
export type Apprentice = z.infer<typeof memberSchema>;

export async function listApprentices(): Promise<Apprentice[]> {
  const { data, error } = await supabase.functions.invoke("manage-apprentice", { body: { action: "list" } });
  if (error) throw new Error("Çırak listesi alınamadı. Yetkinizi ve bağlantıyı kontrol edin.");
  return z.object({ members: z.array(memberSchema) }).parse(data).members;
}

export async function updateApprentice(member: Apprentice, password?: string): Promise<void> {
  const data = apprenticeSchema.omit({ password: true }).parse({ username: member.username, name: member.name });
  const { error, data: result } = await supabase.functions.invoke("manage-apprentice", {
    body: { action: "update", id: member.id, ...data, ...(password ? { password } : {}) },
  });
  if (error || !result?.ok) throw new Error("Hesap güncellenemedi. Kullanıcı adını ve bağlantınızı kontrol edin.");
}

export async function setApprenticeAccess(id: string, enabled: boolean): Promise<void> {
  const { data, error } = await supabase.functions.invoke("manage-apprentice", {
    body: { action: "access", id: z.string().uuid().parse(id), enabled },
  });
  if (error || !data?.ok) throw new Error("Çırak erişimi güncellenemedi.");
}
