export const CONTRACT_TEMPLATES = {
  hizmet: { label:"Hizmet / iş sözleşmesi", body:"HİZMET SÖZLEŞMESİ\n\nMüşteri: {müşteri}\nİş: {iş}\nTarih: {tarih}\nTutar: {tutar}\nSüre: {süre}\n\nİşin kapsamı ve teslim koşulları:\n\nÖdeme planı:\n\nTarafların notları:" },
  taseron: { label:"Taşeron sözleşmesi", body:"TAŞERON ÇALIŞMA TASLAĞI\n\nTaraf: {müşteri}\nİş: {iş}\nTarih: {tarih}\nTutar: {tutar}\nSüre: {süre}\n\nİş kapsamı:\n\nMalzeme ve iş paylaşımı:\n\nTeslim ve ödeme planı:" },
  kapora: { label:"Kapora makbuzu", body:"KAPORA MAKBUZU\n\nMüşteri: {müşteri}\nİş: {iş}\nTarih: {tarih}\nKapora tutarı: {tutar}\nİş süresi: {süre}\n\nÖdeme yöntemi ve açıklama:" },
  teslim: { label:"Teslim tutanağı", body:"TESLİM TUTANAĞI\n\nMüşteri: {müşteri}\nİş: {iş}\nTarih: {tarih}\nTutar: {tutar}\nSüre: {süre}\n\nTeslim edilen işler:\n\nEksikler ve tarafların notları:" },
} as const;
export type ContractTemplate = keyof typeof CONTRACT_TEMPLATES;
export function fillContractTemplate(body:string,fields:Record<string,string>) {
  return body.replace(/\{(müşteri|iş|tutar|tarih|süre)\}/g,(match,key:string)=>fields[key]||match);
}
