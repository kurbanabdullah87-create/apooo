export type PermissionKind = "camera" | "microphone" | "location";

const copy: Record<PermissionKind, string> = {
  camera: "Kamera yalnızca seçtiğiniz fotoğraf veya belgeyi kayda eklemek için açılır. İzin vermezseniz dosya seçerek devam edebilirsiniz.",
  microphone: "Mikrofon yalnızca bu ses notunu kaydetmek için açılır. Kayıt durunca cihaz akışı kapatılır; izin vermezseniz yazılı not ekleyebilirsiniz.",
  location: "Konum yalnızca seçtiğiniz kayda veya hava durumu isteğine eklenir. Hava durumu için koordinatlar Open-Meteo'ya gönderilir. Arka planda izlenmez; konumsuz devam edebilirsiniz.",
};

export function confirmPermissionPrimer(kind: PermissionKind) {
  return typeof window !== "undefined" && window.confirm(`${copy[kind]}\n\nDevam etmek istiyor musunuz?`);
}
