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
  const { processOutreachQueue } = await import("@/lib/outreach");
  const { checkInbox } = await import("@/lib/inbox");

  const schedule = process.env.AI_OUTREACH_CRON || "0 8 * * *";

  cron.schedule(schedule, () => {
    runDailyAiOutreach().then((result) => {
      console.log("[ai-outreach-job] run result:", result);
    });
  });

  // Sends queued cold emails and due follow-ups, one per project per tick (daily cap + spacing applied).
  cron.schedule(process.env.OUTREACH_QUEUE_CRON || "* * * * *", () => {
    processOutreachQueue()
      .then((result) => {
        if (result.length) console.log("[outreach-queue]", result);
      })
      .catch((error) => console.error("[outreach-queue] failed", error));
  });

  // Detects replies (stops follow-ups, sets sentiment) and bounces (adds to do-not-contact list).
  if (process.env.INBOX_CHECK_CRON !== "off") {
    cron.schedule(process.env.INBOX_CHECK_CRON || "*/10 * * * *", () => {
      checkInbox()
        .then((result) => {
          if (result.replies || result.bounces) console.log("[inbox]", result);
        })
        .catch((error) => console.error("[inbox] failed", error));
    });
  }

  console.log(`[ai-outreach-job] scheduled with cron "${schedule}"; outreach queue and inbox checks running`);
}
