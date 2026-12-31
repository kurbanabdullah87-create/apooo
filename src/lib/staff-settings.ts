import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Payload } from "@/lib/work";

export function useStaffSettings(ownerId?: string) {
  return useQuery({ queryKey: ["staff-settings-list", ownerId], enabled: Boolean(ownerId), staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("staff_employment_settings")
        .select("worker_id,title,pay_type,pay_rate,currency,standard_hours,payroll_day,sgk_status,sgk_reminder");
      if (error) throw error;
      return data;
    } });
}
type Rate = { pay_type: string; pay_rate: number | null; currency: string; standard_hours: number };
export function withStaffRate(payload: Payload, settings?: Rate): Payload {
  if (!settings || !settings.pay_rate || settings.pay_rate <= 0) return payload;
  const hours = Math.max(0.25, settings.standard_hours);
  const hourly = settings.pay_type === "hourly" ? settings.pay_rate : settings.pay_rate / hours;
  return { ...payload, rate: settings.pay_type === "hourly" ? hourly * hours : settings.pay_rate,
    hourly_rate: hourly, standard_hours: hours, currency: settings.currency };
}
