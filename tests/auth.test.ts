import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  verifyPassword,
  hashSession,
  registerInputSchema,
  requirePermission,
  parseCookieValue,
  buildAuthCookie,
  getAuthUserFromRequest,
} from "../src/lib/auth";
const user = {
  id: "test-user",
  name: "Operator",
  email: "operator@example.test",
  workspaceId: "workspace-a",
  role: "operator" as const,
};
test("passwords are salted and verified without plaintext storage", async () => {
  const hash = await hashPassword("a-long-test-password", "salt-one");
  assert.equal(hash.length, 128);
  assert.notEqual(hash, await hashPassword("a-long-test-password", "salt-two"));
  assert.equal(
    await verifyPassword("a-long-test-password", "salt-one", hash),
    true,
  );
  assert.equal(await verifyPassword("wrong-password", "salt-one", hash), false);
});
test("registration cannot self-assign roles or a workspace ID", () => {
  const valid = {
    name: "New User",
    email: "new@example.test",
    password: "long-test-password",
    workspaceName: "My workspace",
  };
  assert.ok(registerInputSchema.safeParse(valid).success);
  assert.equal(
    registerInputSchema.safeParse({ ...valid, role: "manager" }).success,
    false,
  );
  assert.equal(
    registerInputSchema.safeParse({ ...valid, workspaceId: "someone-else" })
      .success,
    false,
  );
  assert.equal(
    registerInputSchema.safeParse({ ...valid, password: "short" }).success,
    false,
  );
});
test("viewer and operator permissions fail closed for approval", () => {
  assert.throws(() => requirePermission({ ...user, role: "viewer" }, "write"));
  assert.throws(() => requirePermission(user, "approve"));
  assert.doesNotThrow(() =>
    requirePermission({ ...user, role: "manager" }, "approve"),
  );
});
test("sessions are opaque, hashed, HttpOnly and Secure on HTTPS", () => {
  assert.equal(hashSession("opaque-session").length, 64);
  assert.match(
    buildAuthCookie("opaque-session", "https://example.test"),
    /HttpOnly; SameSite=Lax/,
  );
  assert.match(
    buildAuthCookie("opaque-session", "https://example.test"),
    /Secure/,
  );
  assert.equal(parseCookieValue("reroute_auth=%bad", "reroute_auth"), null);
});
test("forged legacy JWT-like cookies do not authenticate a user", async () => {
  const previous = process.env.MONGODB_URI;
  process.env.MONGODB_URI = "";
  try {
    assert.equal(
      await getAuthUserFromRequest(
        new Request("http://localhost", {
          headers: { Cookie: "reroute_auth=forged.user.token" },
        }),
      ),
      null,
    );
  } finally {
    if (previous === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous;
  }
});
