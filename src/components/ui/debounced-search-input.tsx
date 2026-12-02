import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";

type Props = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
  delay?: number;
};

/** Keeps keystrokes local and sends search updates only after typing pauses. */
export function DebouncedSearchInput({ value, onValueChange, delay = 250, ...props }: Props) {
  const [draft, setDraft] = useState(value);
  const timer = useRef<number | undefined>(undefined);
  const callback = useRef(onValueChange);
  callback.current = onValueChange;

  useEffect(() => {
    setDraft(value);
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    timer.current = undefined;
  }, [value]);
  useEffect(
    () => () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
    },
    [],
  );

  return (
    <Input
      {...props}
      value={draft}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        if (timer.current !== undefined) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          timer.current = undefined;
          callback.current(next);
        }, delay);
      }}
    />
  );
}
