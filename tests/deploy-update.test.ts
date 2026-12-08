import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const script = resolve("deploy/update.sh");
let root: string;
let app: string;
let origin: string;

const git = (dir: string, ...args: string[]) =>
  execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...args]).toString().trim();

const release = (label: string) =>
  [
    "set -eu",
    'app="$(cd "$(dirname "$0")/../.." && pwd)"',
    `test "${label}" != broken-build`,
    `mkdir -p "$app/releases/${label}"`,
    `ln -sfn "$app/releases/${label}" "$app/current"`,
  ].join("\n");

function commit(label: string) {
  writeFileSync(join(origin, "deploy/release.sh"), release(label));
  git(origin, "add", "-A");
  git(origin, "commit", "-qm", label);
  return git(origin, "rev-parse", "HEAD");
}

function stub(name: string, body: string) {
  writeFileSync(join(root, "bin", name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(root, "bin", name), 0o755);
}

const run = (sha: string) =>
  spawnSync("sh", [script], {
    env: { ...process.env, PATH: `${join(root, "bin")}:${process.env.PATH}`, APP_DIR: app, SSH_ORIGINAL_COMMAND: sha },
    encoding: "utf8",
  });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "deploy-"));
  origin = join(root, "origin");
  app = join(root, "app");
  for (const dir of [join(origin, "deploy"), join(root, "bin"), join(app, "releases/old")]) mkdirSync(dir, { recursive: true });
  git(origin, "init", "-qb", "main");
  commit("first");
  execFileSync("git", ["clone", "-q", origin, join(app, "src")]);
  symlinkSync(join(app, "releases/old"), join(app, "current"));
  stub("sudo", `printf '%s\\n' "$*" >> "${join(root, "sudo.log")}"`);
  stub("curl", "exit 0");
});

const current = () => readlinkSync(join(app, "current")).split("/").at(-1);

describe("update script", () => {
  it("publishes the newest commit and restarts only the service", () => {
    const sha = commit("second");
    expect(run(sha).status).toBe(0);
    expect(current()).toBe("second");
    expect(readFileSync(join(root, "sudo.log"), "utf8").trim()).toBe("-n /usr/bin/systemctl restart get-a-job");
  });
  it("refuses anything that is not a commit id", () => {
    for (const bad of ["", "main", "abc123", `${"a".repeat(40)}; id`, "$(id)"]) expect(run(bad).status).toBe(2);
    expect(current()).toBe("old");
    expect(existsSync(join(root, "sudo.log"))).toBe(false);
  });
  it("does not publish a commit that is no longer the newest", () => {
    const stale = commit("second");
    commit("third");
    expect(run(stale).status).toBe(0);
    expect(current()).toBe("old");
  });
  it("keeps the running version when the build fails", () => {
    expect(run(commit("broken-build")).status).not.toBe(0);
    expect(current()).toBe("old");
  });
  it("goes back to the previous version when the new one does not answer", () => {
    stub("curl", "exit 22");
    expect(run(commit("second")).status).toBe(1);
    expect(current()).toBe("old");
    expect(readFileSync(join(root, "sudo.log"), "utf8").trim().split("\n")).toHaveLength(2);
  });
  it("keeps only the three most recent releases", () => {
    for (const name of ["20260101", "20260102", "20260103", "20260104"]) mkdirSync(join(app, "releases", name));
    expect(run(commit("20260105")).status).toBe(0);
    expect(readdirSync(join(app, "releases")).filter((name) => name.startsWith("2026")).length).toBeLessThanOrEqual(3);
    expect(current()).toBe("20260105");
  });
});
