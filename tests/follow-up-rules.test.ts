import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildFollowUpBody,
  followUpSubject,
  isFollowUpDue,
  resolveFollowUpSettings,
} from "../lib/follow-up-rules.ts";

const settings = resolveFollowUpSettings({ followUpDelayDays: 3, followUpMaxSteps: 2 });
const now = new Date("2026-12-10T08:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const base = { status: "sent", step: 0, sentAt: daysAgo(3), hasNextEmail: false, leadStatus: "contacted" };

test("due once the wait has passed", () => {
  assert.equal(isFollowUpDue(base, settings, now), true);
  assert.equal(isFollowUpDue({ ...base, sentAt: daysAgo(2.9) }, settings, now), false);
});

test("stops when the lead moved on, a next email exists, or the last step was sent", () => {
  assert.equal(isFollowUpDue({ ...base, leadStatus: "qualified" }, settings, now), false);
  assert.equal(isFollowUpDue({ ...base, hasNextEmail: true }, settings, now), false);
  assert.equal(isFollowUpDue({ ...base, step: 2 }, settings, now), false);
  assert.equal(isFollowUpDue({ ...base, step: 1 }, settings, now), true);
  assert.equal(isFollowUpDue({ ...base, status: "failed" }, settings, now), false);
});

test("turned off means never due", () => {
  assert.equal(isFollowUpDue(base, { ...settings, followUpEnabled: false }, now), false);
});

test("settings fall back to defaults and clamp", () => {
  assert.deepEqual(resolveFollowUpSettings(null), {
    followUpEnabled: true,
    followUpDelayDays: 3,
    followUpMaxSteps: 2,
    autoSendFollowUps: false,
  });
  assert.equal(resolveFollowUpSettings({ followUpMaxSteps: 99 }).followUpMaxSteps, 5);
});

test("subject threads with a single Re:", () => {
  assert.equal(followUpSubject("Quick idea"), "Re: Quick idea");
  assert.equal(followUpSubject("Re: RE: Quick idea"), "Re: Quick idea");
});

test("body greets by first name, quotes the previous email, and closes the loop on the last step", () => {
  const first = buildFollowUpBody({ step: 1, maxSteps: 2, leadName: "Sam Lee", company: "Acme", signer: "Hari", previousBody: "Hello\nThere" });
  assert.match(first, /^Hi Sam,/);
  assert.match(first, /> Hello\n> There/);
  assert.match(first, /following up/);
  const last = buildFollowUpBody({ step: 2, maxSteps: 2, leadName: "", signer: "Hari", previousBody: "x" });
  assert.match(last, /^Hi there,/);
  assert.match(last, /won't keep filling your inbox/);
});
