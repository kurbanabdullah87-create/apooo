import { registerPlugin } from "@capacitor/core";
export const summary = registerPlugin<{
  update(data: { text: string }): Promise<void>;
  calendar(data: { title: string; start: number; end: number }): Promise<void>;
}>("FieldSummary");
