import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { nextRecurringDate } from "@/lib/recurring";
import type { WorkRecord, Payload } from "@/lib/work";

async function occurrenceId(profile: string, parent: string, date: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`recurring-job:${profile}:${parent}:${date}`)));
  const hex = [...bytes.slice(0, 16)].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20)}`;
}

export function useRecurringJobs(rows: WorkRecord[] | undefined, userId: string | undefined) {
  const { isUsta, activeProfileId } = useBusinessProfile();
  const qc = useQueryClient();
  const running = useRef(false);
  useEffect(() => {
    if (!rows || !userId || !isUsta || !activeProfileId || !navigator.onLine || running.current) return;
    running.current = true;
    void (async () => {
      let changed = false;
      const now = new Date();
      const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-");
      try {
        for (const root of rows) {
          const p = root.payload, frequency = String(p.recurring_frequency ?? "");
          if (p.recurring_parent_id || p.trashed_at || p.archived || p.status === "İptal" ||
              !["weekly","monthly","seasonal"].includes(frequency) || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.date))) continue;
          let date = String(p.date);
          for (const child of rows) {
            const childDate = String(child.payload.date ?? "");
            if (String(child.payload.recurring_parent_id ?? "") === root.id && /^\d{4}-\d{2}-\d{2}$/.test(childDate) && childDate > date) date = childDate;
          }
          let due = "";
          for (let n = 0; n < 520; n++) {
            date = nextRecurringDate(date, frequency === "weekly" ? "weekly" : "monthly", frequency === "seasonal" ? 3 : 1);
            if (date > today) break;
            due = date;
          }
          if (due) {
            date = due;
            const id = await occurrenceId(activeProfileId, root.id, date);
            const payload: Payload = { title:p.title, customer_id:p.customer_id, address:p.address, date, time:p.time,
              planned_hours:p.planned_hours, price:p.price, hourly_rate:p.hourly_rate, material_cost:p.material_cost,
              notes:p.notes, vat_rate:p.vat_rate ?? 0, recurring_parent_id:root.id, status:"Bekliyor", seconds:0 };
            const { error } = await supabase.from("work_records").insert({ id, owner_id:userId, profile_id:activeProfileId, kind:"job", payload });
            if (error && error.code !== "23505") throw error;
            if (!error) changed = true;
          }
        }
      } catch (error) { console.error("Tekrarlayan işler oluşturulamadı", error); }
      finally { running.current = false; if (changed) await qc.invalidateQueries({ queryKey:["work","job"] }); }
    })();
  }, [rows, userId, isUsta, activeProfileId, qc]);
}
