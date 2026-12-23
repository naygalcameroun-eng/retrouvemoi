import assert from "node:assert/strict";
import test from "node:test";
import {
  createFinderAccessToken,
  getFinderChatCookieName,
  hashFinderAccessToken,
  verifyFinderAccessToken,
} from "../lib/finder-chat.ts";

test("creates private chat tokens and verifies them against stored hashes", () => {
  const token = createFinderAccessToken();
  const tokenHash = hashFinderAccessToken(token);

  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.match(tokenHash, /^[a-f0-9]{64}$/);
  assert.equal(verifyFinderAccessToken(token, tokenHash), true);
  assert.equal(verifyFinderAccessToken(`${token}x`, tokenHash), false);
  assert.equal(verifyFinderAccessToken(token, "bad-hash"), false);
  assert.equal(getFinderChatCookieName("report-123"), "rm_finder_chat_report-123");
});
