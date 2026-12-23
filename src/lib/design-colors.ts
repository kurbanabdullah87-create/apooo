export const ACCENT_HUES = [175,150,45,300,20,265,85,350] as const;
// Convert OKLCH to linear sRGB luminance, clipping out-of-gamut channels.
export function oklchLuminance(l:number,c:number,h:number) {
  const a=c*Math.cos(h*Math.PI/180), b=c*Math.sin(h*Math.PI/180);
  const x=(l+.3963377774*a+.2158037573*b)**3;
  const y=(l-.1055613458*a-.0638541728*b)**3;
  const z=(l-.0894841775*a-1.291485548*b)**3;
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  return .2126*clamp(4.0767416621*x-3.3077115913*y+.2309699292*z)
    +.7152*clamp(-1.2684380046*x+2.6097574011*y-.3413193965*z)
    +.0722*clamp(-.0041960863*x-.7034186147*y+1.707614701*z);
}
export function contrast(a:number,b:number) { return (Math.max(a,b)+.05)/(Math.min(a,b)+.05); }
