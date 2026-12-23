import assert from "node:assert/strict";
import test from "node:test";
import {
  createFinderChallenge,
  verifyFinderChallenge,
} from "../lib/finder-captcha.ts";

test("validates a signed arithmetic challenge and rejects tampering", () => {
  const secret = "private-test-secret";
  const challenge = createFinderChallenge(secret);
  const [, left, right] = challenge.question.match(/(\d+) \+ (\d+)/);
  const answer = String(Number(left) + Number(right));

  assert.equal(verifyFinderChallenge(challenge.token, answer, secret), true);
  assert.equal(verifyFinderChallenge(challenge.token, "0", secret), false);
  assert.equal(
    verifyFinderChallenge(`${challenge.token.slice(0, -1)}x`, answer, secret),
    false,
  );
  assert.equal(verifyFinderChallenge(challenge.token, answer, "other-secret"), false);
});
