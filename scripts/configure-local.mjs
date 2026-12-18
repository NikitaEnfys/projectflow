import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const repoRoot = fileURLToPath(new URL("../", import.meta.url));
const conflictFiles = [".env", ".env.local", ".env.development", ".env.development.local"];

function requireLocalUrl(value, label, protocols, port) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} is missing or invalid. Start the local stack first.`);
  }
  if (
    !protocols.includes(parsed.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname) ||
    parsed.port !== String(port)
  ) {
    throw new Error(`${label} must use a loopback address and port ${port}; refusing a non-local or unexpected target.`);
  }
  return value;
}

function required(value, label) {
  if (!value || /["\\\r\n$]/.test(value)) {
    throw new Error(`${label} is missing or is not in the expected local CLI format.`);
  }
  return value;
}

function serializeEnv(values) {
  return (
    "# Generated for local ProjectFlow development only. Do not commit this file.\n" +
    Object.entries(values).map(([key, value]) => `${key}="${value}"`).join("\n") +
    "\n"
  );
}

export function buildLocalEnv(statusText) {
  const status = parseEnv(statusText);
  const api = requireLocalUrl(status.API_URL, "API_URL", ["http:"], 54321);
  const database = requireLocalUrl(status.DB_URL, "DB_URL", ["postgres:", "postgresql:"], 54322);
  return {
    api: {
      DATABASE_URL: required(database, "DB_URL"),
      SUPABASE_URL: required(api, "API_URL"),
      SUPABASE_PUBLISHABLE_KEY: required(status.PUBLISHABLE_KEY || status.ANON_KEY, "PUBLISHABLE_KEY / ANON_KEY"),
      SUPABASE_SECRET_KEY: required(status.SECRET_KEY || status.SERVICE_ROLE_KEY, "SECRET_KEY / SERVICE_ROLE_KEY"),
      SUPABASE_STORAGE_BUCKET: "projectflow-attachments",
      SESSION_SECRET: randomBytes(32).toString("hex"),
      WEB_ORIGIN: "http://localhost:3000",
      API_PUBLIC_URL: "http://localhost:3001",
      EMAIL_PROVIDER: "smtp",
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "54325",
      SMTP_SECURE: "false",
      SMTP_ALLOW_NO_AUTH: "true",
      SMTP_FROM: "ProjectFlow <noreply@projectflow.demo>",
      DEMO_OWNER_EMAIL: "owner@example.com",
      DEMO_AUTH_PASSWORD: "Aa1!" + randomBytes(18).toString("base64url"),
    },
    web: {
      NEXT_PUBLIC_API_URL: "http://localhost:3001",
      API_URL: "http://localhost:3001",
    },
  };
}

export function assertCleanLocalEnv(root, inherited = process.env) {
  const existing = ["api", "web"].flatMap((app) =>
    conflictFiles.map((name) => join("apps", app, name))
  ).filter((path) => existsSync(join(root, path)));
  if (existing.length) {
    throw new Error(
      "Existing configuration detected; no files were overwritten:\n" +
      existing.join("\n") +
      "\nUse a fresh clone for the local demo, or back up and move these files yourself."
    );
  }
  const keys = [
    "DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY",
    "SUPABASE_STORAGE_BUCKET", "SESSION_SECRET", "SESSION_COOKIE_DOMAIN", "WEB_ORIGIN",
    "API_PUBLIC_URL", "NEXT_PUBLIC_API_URL", "API_URL", "EMAIL_PROVIDER", "SMTP_HOST",
    "SMTP_PORT", "SMTP_SECURE", "SMTP_ALLOW_NO_AUTH", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM",
    "DEMO_OWNER_EMAIL", "DEMO_AUTH_PASSWORD",
  ];
  const conflicting = keys.filter((key) => inherited[key] !== undefined);
  if (conflicting.length) {
    throw new Error("Unset these inherited environment variables (use a clean terminal): " + conflicting.join(", "));
  }
}

export function writeLocalEnv(root, config, inherited = process.env) {
  assertCleanLocalEnv(root, inherited);
  const created = [];
  try {
    for (const app of ["api", "web"]) {
      const file = join(root, "apps", app, ".env");
      writeFileSync(file, serializeEnv(config[app]), { flag: "wx", mode: 0o600 });
      created.push(file);
    }
  } catch (error) {
    // Remove only files created by this invocation; never delete existing configuration.
    for (const file of created) unlinkSync(file);
    throw error;
  }
}

function main() {
  assertCleanLocalEnv(repoRoot);
  if (!process.env.npm_execpath) {
    throw new Error("Run this via npm run local:configure from the repository root.");
  }
  let status;
  try {
    status = execFileSync(process.execPath, [
      process.env.npm_execpath,
      "run", "--silent", "local:supabase", "--", "status", "-o", "env",
    ], { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120_000 });
  } catch {
    // Do not dump captured output: it may contain local credentials.
    throw new Error("Could not read the local Supabase status. Run npm run local:start, then npm run local:status to diagnose.");
  }
  const config = buildLocalEnv(status);
  writeLocalEnv(repoRoot, config);
  console.log("Created apps/api/.env and apps/web/.env for local development.");
  console.log("Next: npm run db:generate, npm run db:migrate, npm run local:storage, npm run dev.");
  console.log("Demo credentials are in apps/api/.env (DEMO_OWNER_EMAIL / DEMO_AUTH_PASSWORD).");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
