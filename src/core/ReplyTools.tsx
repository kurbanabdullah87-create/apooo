import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ThumbsUp, ThumbsDown, Share2, Copy, Check } from "lucide-react";
export function ReplyTools({ text, correct }: { text: string; correct: () => void }) {
  const [vote, set] = useState(0),
    [copied, done] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      done(true);
      setTimeout(() => done(false), 1400);
    } catch {
      toast.error("Metni seçip elle kopyalayın.");
    }
  }
  return (
    <>
      <Button
        type="button"
        size="icon"
        className="size-11"
        variant="ghost"
        onClick={() => void copy()}
        aria-label="Kopyala"
      >
        {copied ? <Check className="text-emerald-600" /> : <Copy />}
      </Button>
      {typeof navigator !== "undefined" && navigator.share && (
        <Button
          type="button"
          size="icon"
          className="size-11"
          variant="ghost"
          aria-label="Paylaş"
          onClick={() =>
            void navigator.share({ text }).catch((err) => {
              if (err?.name !== "AbortError") toast.error("Paylaşılamadı");
            })
          }
        >
          <Share2 />
        </Button>
      )}
      {[1, -1].map((v) => (
        <Button
          type="button"
          key={v}
          size="icon"
          aria-label={v === 1 ? "Yararlı" : "Düzeltilmeli"}
          aria-pressed={v === vote}
          className="size-11 aria-pressed:bg-primary/15"
          variant="ghost"
          onClick={() => {
            set(v === vote ? 0 : v);
            if (v === -1 && v !== vote) correct();
          }}
        >
          {v === 1 ? <ThumbsUp /> : <ThumbsDown />}
        </Button>
      ))}
    </>
  );
}
