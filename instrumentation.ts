declare global {
  var __aiOutreachCronStarted: boolean | undefined;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  // On Vercel the daily job runs from Vercel Cron (vercel.json -> /api/cron/ai-outreach).
  // An in-process timer can't run there: serverless functions don't stay alive between requests.
  if (process.env.VERCEL) {
    return;
  }
  if (globalThis.__aiOutreachCronStarted) {
    return;
  }
  globalThis.__aiOutreachCronStarted = true;

  const cron = await import("node-cron");
  const { runDailyAiOutreach } = await import("@/lib/ai-outreach-job");

  const schedule = process.env.AI_OUTREACH_CRON || "0 8 * * *";

  cron.schedule(schedule, () => {
    runDailyAiOutreach().then((result) => {
      console.log("[ai-outreach-job] run result:", result);
    });
  });

  console.log(`[ai-outreach-job] scheduled with cron "${schedule}"`);
}
