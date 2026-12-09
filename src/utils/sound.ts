const enabledKey = "isSoundEnabled";
let context: AudioContext | undefined;

export function isSoundEnabled() {
  try { return typeof localStorage === "undefined" || localStorage.getItem(enabledKey) !== "false"; }
  catch { return true; }
}

export function setSoundEnabled(enabled: boolean) {
  try { localStorage.setItem(enabledKey, String(enabled)); } catch { /* Storage may be unavailable. */ }
}

function tone(frequency: number, duration: number, options: { endFrequency?: number; type?: OscillatorType; volume?: number; delay?: number } = {}) {
  if (!isSoundEnabled() || typeof window === "undefined") return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const start = context.currentTime + (options.delay ?? 0);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = options.type ?? "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    if (options.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(options.volume ?? 0.035, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.006);
  } catch { /* Audio is optional; never block a user action. */ }
}

export const sound = {
  tap: () => tone(620, 0.018, { type: "triangle", volume: 0.022 }),
  toggle: () => { tone(520, 0.018, { volume: 0.025 }); tone(780, 0.018, { volume: 0.02, delay: 0.018 }); },
  swipe: () => tone(430, 0.035, { endFrequency: 760, volume: 0.018 }),
  success: () => { tone(560, 0.045, { volume: 0.025 }); tone(840, 0.055, { volume: 0.025, delay: 0.05 }); },
  delete: () => tone(360, 0.06, { endFrequency: 220, type: "triangle", volume: 0.028 }),
  coin: () => { tone(990, 0.035, { volume: 0.02 }); tone(1320, 0.05, { volume: 0.02, delay: 0.04 }); },
};
