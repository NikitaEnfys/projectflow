import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { buildLocalEnv, writeLocalEnv, assertCleanLocalEnv } from "./configure-local.mjs";

const status = [
  'API_URL="http://127.0.0.1:54321"',
  'DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"',
  'PUBLISHABLE_KEY="sb_publishable_fake"',
  'SECRET_KEY="sb_secret_fake"',
].join("\n");

function tempRoot(t, withWeb = true) {
  const root = mkdtempSync(join(tmpdir(), "projectflow-config-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "apps", "api"), { recursive: true });
  if (withWeb) mkdirSync(join(root, "apps", "web"), { recursive: true });
  return root;
}

test("maps CLI status and generates independent local secrets", () => {
  const a = buildLocalEnv(status);
  const b = buildLocalEnv(status);
  assert.equal(a.api.SUPABASE_URL, "http://127.0.0.1:54321");
  assert.equal(a.api.DATABASE_URL, "postgresql://postgres:postgres@127.0.0.1:54322/postgres");
  assert.equal(a.api.SUPABASE_PUBLISHABLE_KEY, "sb_publishable_fake");
  assert.equal(a.api.SUPABASE_SECRET_KEY, "sb_secret_fake");
  assert.equal(a.api.SESSION_SECRET.length, 64);
  assert.notEqual(a.api.SESSION_SECRET, b.api.SESSION_SECRET);
  assert.notEqual(a.api.DEMO_AUTH_PASSWORD, b.api.DEMO_AUTH_PASSWORD);
  assert.equal(a.api.SMTP_ALLOW_NO_AUTH, "true");
  assert.equal(a.api.WEB_ORIGIN, a.web.API_URL.replace("3001", "3000"));
});

test("supports local legacy anon/service role key names", () => {
  const config = buildLocalEnv(status.replace("PUBLISHABLE_KEY", "ANON_KEY").replace("SECRET_KEY", "SERVICE_ROLE_KEY"));
  assert.equal(config.api.SUPABASE_PUBLISHABLE_KEY, "sb_publishable_fake");
  assert.equal(config.api.SUPABASE_SECRET_KEY, "sb_secret_fake");
});

test("rejects hosted API, hosted DB, incorrect port and missing credentials", () => {
  assert.throws(() => buildLocalEnv(status.replace("http://127.0.0.1:54321", "https://example.supabase.co")), /loopback/);
  assert.throws(() => buildLocalEnv(status.replace("127.0.0.1:54322", "db.example.com:54322")), /loopback/);
  assert.throws(() => buildLocalEnv(status.replace("54322", "54399")), /port 54322/);
  assert.throws(() => buildLocalEnv(status.replace(/SECRET_KEY=.*/, "")), /SECRET_KEY/);
});

test("writes both env files with the correct values and refuses to overwrite", (t) => {
  const root = tempRoot(t);
  const config = buildLocalEnv(status);
  writeLocalEnv(root, config, {});
  const apiPath = join(root, "apps", "api", ".env");
  const webPath = join(root, "apps", "web", ".env");
  const original = readFileSync(apiPath, "utf8");
  assert.deepEqual(parseEnv(original), config.api);
  assert.deepEqual(parseEnv(readFileSync(webPath, "utf8")), config.web);
  assert.throws(() => writeLocalEnv(root, buildLocalEnv(status), {}), /Existing configuration/);
  assert.equal(readFileSync(apiPath, "utf8"), original);
});

test("refuses higher-priority env files and inherited credentials", (t) => {
  const root = tempRoot(t);
  assert.throws(() => assertCleanLocalEnv(root, { DATABASE_URL: "postgresql://cloud.invalid" }), /DATABASE_URL/);
  const cloudPath = join(root, "apps", "api", ".env.local");
  writeFileSync(cloudPath, "SUPABASE_URL=cloud-placeholder\n");
  assert.throws(() => writeLocalEnv(root, buildLocalEnv(status), {}), /Existing configuration/);
  assert.equal(readFileSync(cloudPath, "utf8"), "SUPABASE_URL=cloud-placeholder\n");
  assert.ok(!existsSync(join(root, "apps", "web", ".env")));
});

test("rolls back newly created files if the second write fails", (t) => {
  const root = tempRoot(t, false);
  assert.throws(() => writeLocalEnv(root, buildLocalEnv(status), {}));
  assert.ok(!existsSync(join(root, "apps", "api", ".env")));
});
