import { Capacitor, registerPlugin } from "@capacitor/core";

type AlarmItem = { id: string; at: number };
type ReminderAlarmPlugin = {
  permission(): Promise<{ granted: boolean }>;
  request(): Promise<{ granted: boolean }>;
  sync(options: { items: AlarmItem[] }): Promise<void>;
  preview(): Promise<void>;
};
const NativeAlarm = registerPlugin<ReminderAlarmPlugin>("ReminderAlarm");
export const nativeAlarms = () => Capacitor.getPlatform() === "android";
export const syncNativeAlarms = (items: AlarmItem[]) => NativeAlarm.sync({ items });
export const requestNativeAlarm = () => NativeAlarm.request();
export const nativeAlarmPermission = () => NativeAlarm.permission();
export async function previewReminderAlarm() {
  if (nativeAlarms()) { await NativeAlarm.preview(); return; }
  await unlockReminderAudio();
  playReminderAlarm();
}

let audio: AudioContext | undefined;
let playing: OscillatorNode[] = [];
export async function unlockReminderAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") await audio.resume();
  } catch { /* Audio is unavailable on this device. */ }
}
export function stopReminderAlarm() {
  for (const tone of playing) { try { tone.stop(); } catch { /* Already ended. */ } }
  playing = [];
  try { navigator.vibrate?.(0); } catch { /* Unsupported. */ }
}
export function playReminderAlarm() {
  try {
    navigator.vibrate?.([500, 200, 500, 200, 800, 200, 500, 200, 800]);
    if (!audio || audio.state !== "running") return;
    stopReminderAlarm();
    const start = audio.currentTime + 0.02;
    for (let i = 0; i < 16; i++) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + i * 0.75;
      tone.type = "sine";
      tone.frequency.value = i % 2 ? 740 : 880;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.18, at + 0.04);
      gain.gain.setValueAtTime(0.18, at + 0.38);
      gain.gain.linearRampToValueAtTime(0, at + 0.55);
      tone.connect(gain); gain.connect(audio.destination);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
      tone.start(at); tone.stop(at + 0.56); playing.push(tone);
    }
    navigator.vibrate?.([500, 200, 500, 200, 800, 200, 500, 200, 800]);
  } catch { /* Device settings may disable audio or vibration. */ }
}
