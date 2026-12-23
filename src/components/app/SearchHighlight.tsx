import { Fragment } from "react";

const fold = (value: string) => value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("ı", "i");
export function SearchHighlight({ text, term }: { text: string; term: string }) {
  const chars = Array.from(text);
  let normalized = "";
  const positions: number[] = [];
  chars.forEach((char, index) => {
    const part = fold(char);
    normalized += part;
    for (let i = 0; i < part.length; i++) positions.push(index);
  });
  const needle = fold(term.trim());
  if (!needle) return <>{text}</>;
  const parts: { text: string; match: boolean }[] = [];
  let cursor = 0, offset = 0;
  while (offset < normalized.length) {
    const found = normalized.indexOf(needle, offset);
    if (found < 0) break;
    const start = positions[found]!, end = positions[found + needle.length - 1]! + 1;
    if (start > cursor) parts.push({ text: chars.slice(cursor, start).join(""), match: false });
    parts.push({ text: chars.slice(start, end).join(""), match: true });
    cursor = end; offset = found + needle.length;
  }
  if (cursor < chars.length) parts.push({ text: chars.slice(cursor).join(""), match: false });
  return <>{parts.map((part, i) => <Fragment key={i}>{part.match ? <mark className="rounded bg-primary/20 text-foreground">{part.text}</mark> : part.text}</Fragment>)}</>;
}
