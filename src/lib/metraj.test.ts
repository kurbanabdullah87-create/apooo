import { describe, expect, it } from "vitest";
import { calculateMetraj, defaultOptions, roomMetrics, type Room } from "./metraj";
const room:Room={id:"r",name:"Oda",width:4,length:5,height:3,openings:[{width:1,height:2,count:1}],points:4,cablePerPoint:5,pipe:12};
describe("metraj",()=>{
  it("hesaplar ve boşlukları düşer",()=>expect(roomMetrics(room)).toEqual({floor:20,perimeter:18,volume:60,wall:52,openingsExceedWall:false}));
  it("sıfır ve aşırı boşlukta negatif alan üretmez",()=>{
    expect(roomMetrics({...room,width:0,length:0}).wall).toBe(0);
    expect(roomMetrics({...room,openings:[{width:100,height:100,count:2}]})).toMatchObject({wall:0,openingsExceedWall:true});
  });
  it("fire ve ondalık yuvarlamayı uygular",()=>{
    expect(calculateMetraj([room],"boya",defaultOptions).materials[0]!.quantity).toBe(11.44);
    expect(calculateMetraj([room],"elektrik",defaultOptions).materials).toEqual([{name:"Elektrik noktası",unit:"adet",quantity:4},{name:"Kablo",unit:"m",quantity:22}]);
  });
  it("çoklu odayı toplar ve geçersiz verime bölmez",()=>{
    expect(calculateMetraj([room,room],"parke",defaultOptions).totals.floor).toBe(40);
    expect(calculateMetraj([room],"boya",{...defaultOptions,coverage:0}).materials).toEqual([]);
  });
});
