const decoder = new TextDecoder();
const MAX_FILE = 10 * 1024 * 1024, MAX_XML = 8 * 1024 * 1024;

async function unzipXml(bytes: Uint8Array<ArrayBuffer>, name: string): Promise<string | null> {
  const view = new DataView(bytes.buffer);
  let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--) if(view.getUint32(i,true)===0x06054b50){end=i;break;}
  if(end<0) throw Error("Geçersiz Excel dosyası.");
  const count=view.getUint16(end+10,true);
  if(count>500) throw Error("Excel dosyasında çok fazla bölüm var.");
  let pos=view.getUint32(end+16,true);
  for(let i=0;i<count;i++){
    if(pos+46>bytes.length || view.getUint32(pos,true)!==0x02014b50) throw Error("Geçersiz Excel dizini.");
    const flags=view.getUint16(pos+8,true), method=view.getUint16(pos+10,true), size=view.getUint32(pos+20,true), length=view.getUint32(pos+24,true);
    const nameLen=view.getUint16(pos+28,true), extra=view.getUint16(pos+30,true), comment=view.getUint16(pos+32,true), offset=view.getUint32(pos+42,true);
    const entry=decoder.decode(bytes.slice(pos+46,pos+46+nameLen)); pos+=46+nameLen+extra+comment;
    if(entry!==name) continue;
    if(flags&1 || length>MAX_XML || offset+30>bytes.length || view.getUint32(offset,true)!==0x04034b50) throw Error("Excel bölümü desteklenmiyor.");
    const start=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true);
    if(start+size>bytes.length) throw Error("Eksik Excel bölümü.");
    const data=bytes.slice(start,start+size);
    if(method===0) { if(data.length!==length) throw Error("Geçersiz bölüm boyutu."); return decoder.decode(data); }
    if(method!==8 || typeof DecompressionStream==="undefined") throw Error("Bu cihaz sıkıştırılmış Excel dosyasını açamıyor.");
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const chunks:Uint8Array[]=[];let total=0;
    while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_XML||total>length){await reader.cancel();throw Error("Excel bölümü çok büyük.");}chunks.push(value);}
    if(total!==length) throw Error("Geçersiz bölüm boyutu.");
    const out=new Uint8Array(total);let index=0;for(const chunk of chunks){out.set(chunk,index);index+=chunk.length;}
    return decoder.decode(out);
  }
  return null;
}
function xml(text:string) {
  if(/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("Geçersiz XML.");
  const doc=new DOMParser().parseFromString(text,"application/xml");
  if(doc.querySelector("parsererror")) throw Error("Geçersiz Excel içeriği.");
  return doc;
}
function columnIndex(ref:string) {
  const letters=/^[A-Z]+/.exec(ref)?.[0]||"";
  return [...letters].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
}
export async function readXlsxRows(file: Blob): Promise<string[][]> {
  if(file.size>MAX_FILE) throw Error("Excel dosyası 10 MB sınırını aşıyor.");
  const bytes=new Uint8Array(await file.arrayBuffer());
  const workbook=await unzipXml(bytes,"xl/workbook.xml");
  const rels=await unzipXml(bytes,"xl/_rels/workbook.xml.rels");
  let path="xl/worksheets/sheet1.xml";
  if(workbook&&rels){
    const sheets=[...xml(workbook).querySelectorAll("sheet")];
    const sheet=sheets.find(s=>s.getAttribute("name")==="Detay")||sheets[0];
    const id=sheet?.getAttribute("r:id");
    const rel=[...xml(rels).querySelectorAll("Relationship")].find(r=>r.getAttribute("Id")===id);
    const target=rel?.getAttribute("Target");
    if(target && !target.includes("..") && !rel?.hasAttribute("TargetMode")) path=target.startsWith("/")?target.slice(1):"xl/"+target;
  }
  const content=await unzipXml(bytes,path);
  if(!content) throw Error("Çalışma sayfası bulunamadı.");
  const shared=await unzipXml(bytes,"xl/sharedStrings.xml");
  const strings=shared?[...xml(shared).querySelectorAll("si")].map(si=>[...si.querySelectorAll("t")].map(t=>t.textContent||"").join("")):[];
  const rows:string[][]=[];
  for(const row of [...xml(content).querySelectorAll("row")].slice(0,1002)){
    const values:string[]=[];
    for(const cell of row.querySelectorAll("c")){
      const col=columnIndex(cell.getAttribute("r")||"");if(col<0||col>=40)continue;
      if(cell.querySelector("f")) throw Error("Formüllü hücreler içe aktarılamaz.");
      const type=cell.getAttribute("t"),value=cell.querySelector("v")?.textContent||"";
      values[col]=type==="s"?(strings[Number(value)]||""):type==="inlineStr"?[...cell.querySelectorAll("t")].map(t=>t.textContent||"").join(""):value;
    }
    if(values.some(Boolean)) rows.push(values);
  }
  return rows;
}
