declare global {
  var __aiOutreachCronStarted: boolean | undefined;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  if (globalThis.__aiOutreachCronStarted) {
    return;
  }
  globalThis.__aiOutreachCronStarted = true;

  const cron = await import("node-cron");
  const { runDailyAiOutreach } = await import("@/lib/ai-outreach-job");
  const { runFollowUpSequence } = await import("@/lib/follow-up-sequence");

  const schedule = process.env.AI_OUTREACH_CRON || "0 8 * * *";

  cron.schedule(schedule, () => {
    runDailyAiOutreach()
      .then((result) => console.log("[ai-outreach-job] run result:", result))
      .catch((error) => console.error("[ai-outreach-job] run failed:", error))
      .then(() => runFollowUpSequence())
      .then((result) => console.log("[follow-up-sequence] run result:", result))
      .catch((error) => console.error("[follow-up-sequence] run failed:", error));
  });

  console.log(`[ai-outreach-job] scheduled with cron "${schedule}"`);
}
