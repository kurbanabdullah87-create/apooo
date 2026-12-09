import { useMemo } from "react";

export function AnimatedNumber({ value, className = "" }: { value: string | number; className?: string }) {
  const text = String(value);
  const characters = useMemo(() => Array.from(text), [text]);
  return (
    <span className={`animated-number num ${className}`} aria-live="polite" aria-label={text}>
      {characters.map((character, index) => /[\d]/.test(character)
        ? <span className="animated-number-digit" key={`${index}-${character}`}>{character}</span>
        : <span className="animated-number-symbol" key={`${index}-${character}`}>{character}</span>)}
    </span>
  );
}
