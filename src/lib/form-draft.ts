import { useEffect, useRef, useState, type RefObject } from "react";
import { del, get, set } from "idb-keyval";
import { decryptUserCache, encryptUserCache } from "@/lib/security/cryptoVault";

type Field = { key: string; type: string; value: string; checked?: boolean };
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
function controls(form: HTMLFormElement): Control[] {
  return Array.from(form.elements).filter((el): el is Control =>
    (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)
    && !el.disabled && !("readOnly" in el && el.readOnly)
    && !(el instanceof HTMLInputElement && ["hidden", "password", "file", "submit", "button", "reset"].includes(el.type))
    && !/^(cc-|one-time-code)/i.test(el.autocomplete));
}
function fieldKey(el: Control, index: number) { return el.id ? "id:" + el.id : el.name ? "name:" + el.name + ":" + (el instanceof HTMLInputElement && el.type === "radio" ? el.value : "") : "index:" + index; }
export function readFormFields(form: HTMLFormElement): Field[] {
  return controls(form).map((el, index) => ({
    key: fieldKey(el, index), type: el.type, value: el.value,
    ...(el instanceof HTMLInputElement && ["checkbox", "radio"].includes(el.type) ? { checked: el.checked } : {}),
  }));
}
export function restoreFormFields(form: HTMLFormElement, fields: Field[]) {
  for (const [index, el] of controls(form).entries()) {
    const field = fields.find((f) => f.key === fieldKey(el, index) && f.type === el.type);
    if (!field) continue;
    if (el instanceof HTMLInputElement && ["checkbox", "radio"].includes(el.type)) {
      if (el.checked !== field.checked && (el.type !== "radio" || field.checked)) el.click();
      continue;
    }
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, field.value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  }
}

export function useFormDraft(open: boolean, title: string, form: RefObject<HTMLFormElement | null>) {
  const key = useRef<{ user: string; storage: string } | null>(null);
  const saved = useRef<Field[] | null>(null);
  const submitted = useRef(false);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<{ user: string; storage: string; fields: Field[] } | null>(null);
  const [available, setAvailable] = useState(false);
  function flush() {
    if (timer.current) clearTimeout(timer.current);
    const item = pending.current;
    pending.current = null;
    if (item) chain.current = chain.current.catch(() => {}).then(async () => set(item.storage, await encryptUserCache(item.user, item.fields))).catch(() => {});
  }
  function discardSubmitted() {
    if (timer.current) clearTimeout(timer.current);
    pending.current = null;
    if (key.current) {
      const { storage } = key.current;
      chain.current = chain.current.catch(() => {}).then(() => del(storage)).catch(() => {});
    }
  }
  useEffect(() => {
    if (!open) {
      if (submitted.current && key.current) {
        discardSubmitted();
      } else flush();
      submitted.current = false; key.current = null; saved.current = null; setAvailable(false);
      return;
    }
    let active = true;
    void import("@/integrations/supabase/client").then(async ({ supabase }) => {
      const { data } = await supabase.auth.getSession();
      if (!active || !data.session?.user.id) return;
      const user = data.session.user.id;
      const storage = "form-draft:" + user + ":" + window.location.pathname + ":" + title;
      key.current = { user, storage };
      const fields = await decryptUserCache<Field[]>(user, await get(storage));
      if (active && !saved.current && Array.isArray(fields)) { saved.current = fields; setAvailable(true); }
    }).catch(() => {});
    return () => { active = false; };
  }, [open, title]);
  useEffect(() => () => { if (submitted.current) discardSubmitted(); else flush(); }, []);
  function record() {
    if (!key.current || !form.current) return;
    const fields = readFormFields(form.current);
    if (fields.length < 4) return;
    const current = key.current;
    saved.current = fields;
    pending.current = { ...current, fields };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 350);
  }
  function restore() {
    if (!form.current || !saved.current) return;
    const fields = saved.current;
    restoreFormFields(form.current, fields);
    requestAnimationFrame(() => { if (form.current) restoreFormFields(form.current, fields); });
    setAvailable(false);
  }
  function markSubmitted() { submitted.current = true; }
  function keepDraft() { submitted.current = false; }
  return { available, record, restore, markSubmitted, keepDraft };
}

export function useStructuredDraft<T>(open: boolean, title: string, value: T, apply: (value: T) => void) {
  const storage = useRef<{ user: string; name: string } | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const touched = useRef(false);
  const [saved, setSaved] = useState<T | undefined>(undefined);
  useEffect(() => {
    if (!open) { storage.current = null; touched.current = false; setSaved(undefined); return; }
    let active = true;
    void import("@/integrations/supabase/client").then(async ({ supabase }) => {
      const { data } = await supabase.auth.getSession();
      if (!active || !data.session?.user.id) return;
      const user = data.session.user.id;
      const name = "structured-draft:" + user + ":" + window.location.pathname + ":" + title;
      storage.current = { user, name };
      const draft = await decryptUserCache<T>(user, await get(name));
      if (active && !touched.current) setSaved(draft);
    }).catch(() => {});
    return () => { active = false; };
  }, [open, title]);
  useEffect(() => {
    const current = storage.current;
    if (!open || !touched.current || !current) return;
    chain.current = chain.current.catch(() => {}).then(async () => set(current.name, await encryptUserCache(current.user, value))).catch(() => {});
  }, [open, value]);
  function clear() {
    touched.current = false; setSaved(undefined);
    const current = storage.current;
    if (current) chain.current = chain.current.catch(() => {}).then(() => del(current.name)).catch(() => {});
  }
  function restore() { if (saved !== undefined) { touched.current = false; apply(saved); setSaved(undefined); } }
  return { available: saved !== undefined, touch: () => { touched.current = true; }, restore, clear };
}
