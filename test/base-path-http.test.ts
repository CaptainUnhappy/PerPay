import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { normalizeBasePath, joinPublicPath, publicBaseUrl, publicUrl } from "../src/shared/base-path.ts";
import { authenticationCookiePath, csrfCookieName, sessionCookieName } from "../src/http/auth-cookies.ts";
import { createApp } from "../src/http/app.ts";
import { createConfiguredHttpServices, HTTP_TEST_ADMIN_PASSWORD } from "./http-fixture.ts";

describe("subpath deployment", () => {
  it("normalizes safe mount prefixes and joins public URLs", () => {
    assert.equal(normalizeBasePath(""), "");
    assert.equal(normalizeBasePath("/"), "");
    assert.equal(normalizeBasePath("/perpay/"), "/perpay");
    assert.equal(normalizeBasePath("/a/b"), "/a/b");
    for (const value of ["perpay", "//perpay", "/a/../b", "/a//b", "/perpay?x=1", "/per pay"]) {
      assert.throws(() => normalizeBasePath(value));
    }
    assert.equal(joinPublicPath("/perpay", "/admin/"), "/perpay/admin/");
    assert.equal(publicBaseUrl("https://pay.example.com/", "/perpay"), "https://pay.example.com/perpay");
    assert.equal(publicUrl("https://pay.example.com", "/perpay", "/checkout/x"), "https://pay.example.com/perpay/checkout/x");
  });

  it("scopes prefixed cookies under a path-safe name", () => {
    assert.equal(sessionCookieName(true), "__Host-perpay_session");
    assert.equal(csrfCookieName(true), "__Host-perpay_csrf");
    assert.equal(sessionCookieName(true, "/perpay"), "__Secure-perpay_session");
    assert.equal(csrfCookieName(true, "/perpay"), "__Secure-perpay_csrf");
    assert.equal(sessionCookieName(false, "/perpay"), "perpay_session");
    assert.equal(authenticationCookiePath(""), "/");
    assert.equal(authenticationCookiePath("/perpay"), "/perpay");
  });

  it("prefixes redirects, CSP reporting and cookie paths for the configured mount", async () => {
    const directory = mkdtempSync(join(tmpdir(), "perpay-base-path-"));
    const services = await createConfiguredHttpServices({
      directory,
      apiSecret: Buffer.alloc(32, 0x5a).toString("base64url"),
      collectionCodePayload: "https://qr.alipay.com/base-path-test",
      environment: { PERPAY_BASE_PATH: "/perpay" },
    });
    const app = createApp({ ...services, startedAt: new Date() });
    try {
      const root = await app.request("/");
      assert.equal(root.status, 302);
      assert.equal(root.headers.get("location"), "/perpay/admin/");
      const canonical = await app.request("/admin?view=orders&name=a%20b");
      assert.equal(canonical.status, 308);
      assert.equal(canonical.headers.get("location"), "/perpay/admin/?view=orders&name=a%20b");

      const login = await app.request("/api/admin/v1/session/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: services.config.publicOrigin },
        body: JSON.stringify({ password: HTTP_TEST_ADMIN_PASSWORD }),
      });
      assert.equal(login.status, 200);
      const cookies = login.headers.getSetCookie();
      const session = cookies.find((value) => value.startsWith("perpay_session="));
      const csrf = cookies.find((value) => value.startsWith("perpay_csrf="));
      assert.ok(session);
      assert.ok(csrf);
      assert.match(session, /Path=\/perpay(?:;|$)/);
      assert.match(csrf, /Path=\/perpay(?:;|$)/);

      const adminPage = await app.request("/admin/");
      assert.equal(adminPage.status, 200);
      assert.equal(adminPage.headers.get("reporting-endpoints"), 'csp-endpoint="/perpay/api/public/v1/csp-report"');
    } finally {
      services.database.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("uses __Secure cookies scoped to the mount and keeps Clear-Site-Data off a shared origin", async () => {
    const directory = mkdtempSync(join(tmpdir(), "perpay-base-path-https-"));
    const services = await createConfiguredHttpServices({
      directory,
      apiSecret: Buffer.alloc(32, 0x6b).toString("base64url"),
      collectionCodePayload: "https://qr.alipay.com/base-path-https-test",
      publicUrl: "https://pay.example.com",
      environment: { PERPAY_BASE_PATH: "/perpay", PERPAY_TRUSTED_PROXY_CIDRS: "127.0.0.1/32" },
    });
    const app = createApp({ ...services, startedAt: new Date() });
    try {
      const origin = "https://pay.example.com";
      const login = await app.request("/api/admin/v1/session/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify({ password: HTTP_TEST_ADMIN_PASSWORD }),
      });
      assert.equal(login.status, 200);
      const cookies = login.headers.getSetCookie();
      const session = cookies.find((value) => value.startsWith("__Secure-perpay_session="));
      const csrf = cookies.find((value) => value.startsWith("__Secure-perpay_csrf="));
      assert.ok(session);
      assert.ok(csrf);
      assert.match(session, /Path=\/perpay(?:;|$)/);
      assert.match(session, /Secure/);
      assert.doesNotMatch(session, /__Host-/);
      assert.match(csrf, /Path=\/perpay(?:;|$)/);
      const loginBody = (await login.json()) as { data: { csrf_token: string } };
      const cookieHeader = [session, csrf].map((value) => value.split(";", 1)[0]).join("; ");
      const logout = await app.request("/api/admin/v1/session/logout", {
        method: "POST",
        headers: { "content-type": "application/json", origin, cookie: cookieHeader, "x-csrf-token": loginBody.data.csrf_token },
        body: "{}",
      });
      assert.equal(logout.status, 204);
      assert.equal(logout.headers.get("clear-site-data"), null);
      assert.ok(logout.headers.getSetCookie().some((value) => value.startsWith("__Secure-perpay_session=") && /Path=\/perpay/.test(value)));
    } finally {
      services.database.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
