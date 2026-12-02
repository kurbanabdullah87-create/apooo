import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizeUsername, USERNAME_RE } from "@/lib/username";

const apprenticeSchema = z.object({
  username: z.string().trim().min(3).max(64).transform(normalizeUsername).refine((value) => USERNAME_RE.test(value), "Kullanıcı adı geçersiz."),
  password: z.string().min(12, "Şifre en az 12 karakter olmalı.").max(128),
  name: z.string().trim().min(2).max(100),
}).strict();

export async function createApprentice(input: { data: unknown }): Promise<{ id: string }> {
  const data = apprenticeSchema.parse(input.data);
  const { data: result, error } = await supabase.functions.invoke<{ id?: string; error?: string }>("create-apprentice", { body: data });
  if (error || !result?.id) throw new Error(result?.error || "Çırak hesabı açılamadı. Yetkiyi ve bağlantıyı kontrol edin.");
  return { id: result.id };
}
