import { describe, expect, it } from "vitest";
import { WEBHOOK_EVENT_LABELS, WEBHOOK_EVENTS, isPrivateWebhookHost } from "./integrations";

describe("webhook safety", () => {
  it("rejects loopback and private network hosts", () => {
    for (const host of [
      "localhost",
      "api.localhost",
      "service.local",
      "127.0.0.1",
      "0.0.0.0",
      "10.0.0.5",
      "172.16.4.2",
      "172.31.9.9",
      "192.168.1.20",
      "169.254.169.254",
      "::1",
      "[::1]",
      "fd00::1",
    ]) {
      expect(isPrivateWebhookHost(host)).toBe(true);
    }
  });

  it("allows public hostnames and addresses", () => {
    for (const host of ["example.com", "hooks.slack.com", "8.8.8.8", "172.32.0.1", "203.0.113.10"]) {
      expect(isPrivateWebhookHost(host)).toBe(false);
    }
  });

  it("documents every supported event", () => {
    for (const event of WEBHOOK_EVENTS) {
      expect(WEBHOOK_EVENT_LABELS[event]).toBeTruthy();
    }
  });
});
