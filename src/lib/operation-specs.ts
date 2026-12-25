type Field = { key:string; label:string; type:"text"|"number"|"date"|"time"|"select"|"textarea"; options?:[string,string][]; optional?:boolean };
export type OperationSpec = { id:string; group:"finance"|"work"|"staff"|"equipment"|"customer"; title:string; fields:Field[] };
const text=(key:string,label:string,optional=false):Field=>({key,label,type:"text",optional});
const num=(key:string,label:string):Field=>({key,label,type:"number"});
const date=(key:string,label:string):Field=>({key,label,type:"date"});
const select=(key:string,label:string,options:[string,string][]):Field=>({key,label,type:"select",options});
const currency=select("currency","Para birimi",[["TRY","TRY"],["USD","USD"],["EUR","EUR"],["GBP","GBP"]]);
const note:Field={key:"note",label:"Açıklama",type:"textarea",optional:true};
export const operationSpecs:OperationSpec[]=[
 {id:"cheque",group:"finance",title:"Çek ve senet takibi",fields:[text("name","Belge no"),select("type","Tür",[["cheque","Çek"],["note","Senet"]]),select("direction","Yön",[["asset","Alacak"],["debt","Borç"]]),num("amount","Tutar"),currency,date("due","Vade"),select("status","Durum",[["open","Açık"],["paid","Kapandı"]]),note]},
 {id:"asset",group:"finance",title:"Net değer panosu",fields:[text("name","Varlık veya borç adı"),select("direction","Tür",[["asset","Varlık"],["debt","Borç"]]),num("amount","Değer"),currency,date("date","Değerleme tarihi"),note]},
 {id:"invoice",group:"finance",title:"Fatura taslağı PDF",fields:[text("name","Belge numarası"),text("customer","Müşteri"),text("item","Mal veya hizmet"),num("quantity","Miktar"),num("price","Birim fiyat"),num("vat","KDV oranı (%)"),currency,date("date","Düzenlenme tarihi"),note]},
 {id:"material",group:"work",title:"Malzeme maliyet şablonları",fields:[text("name","Şablon adı"),text("item","Malzeme"),text("unit","Birim"),num("quantity","Miktar"),num("price","Birim maliyet"),currency,note]},
 {id:"shift",group:"staff",title:"Vardiya planı",fields:[text("name","Çalışan"),date("date","Vardiya tarihi"),{key:"start",label:"Başlangıç",type:"time"},{key:"end",label:"Bitiş",type:"time"},text("location","Konum",true),note]},
 {id:"staff_expense",group:"staff",title:"Harcırah ve yol/yemek gideri",fields:[text("name","Çalışan"),select("type","Tür",[["travel","Yol"],["meal","Yemek"],["allowance","Harcırah"]]),num("amount","Tutar"),currency,date("date","Tarih"),text("job","İş",true),note]},
 {id:"loan",group:"equipment",title:"Alet ödünç defteri",fields:[text("name","Alet"),text("recipient","Teslim alan"),date("date","Verilme tarihi"),date("due","İade tarihi"),select("status","Durum",[["out","Ödünçte"],["returned","İade edildi"]]),note]},
 {id:"birthday",group:"customer",title:"Doğum günü ve bayram mesajları",fields:[text("name","Müşteri veya grup"),text("phone","Telefon",true),select("type","Tür",[["birthday","Doğum günü"],["holiday","Bayram"]]),date("date","Özel gün"),{key:"message",label:"Mesaj şablonu",type:"textarea"}]},
 {id:"away",group:"customer",title:"Mesai dışı yanıt şablonu",fields:[text("name","Şablon adı"),{key:"start",label:"Mesai başlangıcı",type:"time"},{key:"end",label:"Mesai bitişi",type:"time"},{key:"message",label:"Yanıt",type:"textarea"}]},
];
