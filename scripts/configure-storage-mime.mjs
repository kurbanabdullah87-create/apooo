// Varsayılan salt okunur. --apply yalnız onaylanmış ortamda kullanılmalı.
import { createClient } from "@supabase/supabase-js";
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Sunucu ortam değişkenleri gerekli.");
const client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await client.storage.getBucket("saha-media");
if (error || !data || data.public) throw new Error("Özel saha-media kovası doğrulanamadı.");
const types = ["image/jpeg", "image/png", "image/webp", "audio/*", "application/pdf"];
if (!process.argv.includes("--apply")) {
  console.log("Plan: saha-media MIME sınırı", types.join(", "), "Mevcut boyut sınırı korunur.");
} else {
  const result = await client.storage.updateBucket("saha-media", { public: false, allowedMimeTypes: types, fileSizeLimit: data.file_size_limit ?? undefined });
  if (result.error) throw new Error("Kova ayarı güncellenemedi.");
  console.log("saha-media MIME sınırı güncellendi.");
}

