import { describe, expect, it } from "vitest";
import { pausePayload, pauseSummary, resumePayload } from "./pause-log";

describe("job pauses", () => {
  it("records elapsed work and closes the pause on resume", () => {
    const paused = pausePayload({ seconds: 60, started_at: "2026-01-01T10:00:00Z" }, "Mola", new Date("2026-01-01T10:01:00Z"));
    expect(paused.seconds).toBe(120);
    expect(paused.started_at).toBeNull();
    const resumed = resumePayload(paused, new Date("2026-01-01T10:11:00Z"));
    expect(pauseSummary(resumed)[0]?.minutes).toBe(10);
    expect(resumed.status).toBe("Devam Ediyor");
  });
});
