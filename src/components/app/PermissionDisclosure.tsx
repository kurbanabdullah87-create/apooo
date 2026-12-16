import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function PermissionDisclosure({ title, description, onAllow, onCancel }: { title: string; description: string; onAllow: () => void; onCancel: () => void }) {
  return <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" onClick={onCancel}>Vazgeç</Button><Button type="button" onClick={onAllow}>Devam et</Button></DialogFooter></DialogContent></Dialog>;
}
