import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const script = resolve("deploy/coolify-deploy.sh");
const token = "7|secreto-de-prueba";
const sha = "a".repeat(40);
let root: string;

function stub(name: string, body: string) {
  writeFileSync(join(root, "bin", name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(root, "bin", name), 0o755);
}

const log = (name: string) => (existsSync(join(root, name)) ? readFileSync(join(root, name), "utf8") : "");

function api({ deploy = '{"deployments":[{"deployment_uuid":"dep1"}]}', statuses = ["finished"], site = 0 } = {}) {
  writeFileSync(join(root, "statuses"), `${statuses.join("\n")}\n`);
  stub(
    "curl",
    `printf '%s\\n' "$*" >> "${root}/curl.log"
case "$*" in
  *--config*) cat >> "${root}/config.log" ;;
esac
case "$*" in
  *"/api/v1/deploy?"*) printf '%s' '${deploy}' ;;
  */api/v1/deployments/*)
    status=$(head -n 1 "${root}/statuses")
    if [ "$(wc -l < "${root}/statuses")" -gt 1 ]; then
      tail -n +2 "${root}/statuses" > "${root}/rest"
      mv "${root}/rest" "${root}/statuses"
    fi
    [ "$status" != error ] || exit 22
    printf '{"status":"%s"}' "$status" ;;
  *) exit ${site} ;;
esac`,
  );
}

function remote(head: string, code = 0) {
  stub("git", `printf '%s\\n' "$*" >> "${root}/git.log"\n[ -z "${head}" ] || printf '%s\\trefs/heads/main\\n' "${head}"\nexit ${code}`);
}

const run = (overrides: Record<string, string> = {}) =>
  spawnSync("sh", [script], {
    env: {
      ...process.env,
      PATH: `${join(root, "bin")}:${process.env.PATH}`,
      COOLIFY_TOKEN: token,
      COOLIFY_SSH_KEY: "llave",
      COOLIFY_HOST: "192.0.2.1",
      COOLIFY_KNOWN_HOSTS: "192.0.2.1 ssh-ed25519 AAAA",
      COOLIFY_APP_UUID: "app1",
      COOLIFY_SITE_URL: "https://sitio.test",
      GITHUB_SHA: sha,
      ...overrides,
    },
    encoding: "utf8",
  });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "coolify-"));
  mkdirSync(join(root, "bin"));
  stub("ssh", `printf '%s\\n' "$*" >> "${root}/ssh.log"`);
  stub("sleep", "exit 0");
  remote(sha);
  api();
});

describe("coolify deploy script", () => {
  it("deploys through the tunnel, waits, checks the site and closes the tunnel", () => {
    api({ statuses: ["queued", "error", "in_progress", "finished"] });
    const result = run();
    expect(result.status).toBe(0);
    const [open, close] = log("ssh.log").trim().split("\n");
    expect(open).toContain("StrictHostKeyChecking=yes");
    expect(open).toContain("-L 127.0.0.1:18000:127.0.0.1:8000 coolify-tunnel@192.0.2.1");
    expect(close).toContain("-O exit");
    expect(log("curl.log")).toContain("--request POST http://127.0.0.1:18000/api/v1/deploy?uuid=app1");
    expect(log("curl.log").trim().split("\n").at(-1)).toContain("https://sitio.test");
  });
  it("sends the token only through standard input", () => {
    const result = run();
    expect(log("config.log")).toContain(`Authorization: Bearer ${token}`);
    expect(log("curl.log") + log("ssh.log") + result.stdout + result.stderr).not.toContain(token);
  });
  it.each(["COOLIFY_TOKEN", "COOLIFY_SSH_KEY", "COOLIFY_HOST", "COOLIFY_KNOWN_HOSTS", "COOLIFY_APP_UUID", "COOLIFY_SITE_URL"])(
    "warns and does nothing without %s",
    (name) => {
      const result = run({ [name]: "" });
      expect(result.status).toBe(0);
      expect(result.stdout).toContain(`::warning::Falta ${name}`);
      expect(log("ssh.log") + log("curl.log")).toBe("");
    },
  );
  it("rejects an application id that would change the request", () => {
    expect(run({ COOLIFY_APP_UUID: "app1&force=true" }).status).toBe(1);
    expect(log("ssh.log")).toBe("");
  });
  it("fails without calling the API when the tunnel does not open", () => {
    stub("ssh", "exit 255");
    expect(run().status).toBe(1);
    expect(log("curl.log")).toBe("");
  });
  it("skips with a warning when main has moved past the tested commit", () => {
    remote("b".repeat(40));
    const result = run();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("::warning::");
    expect(log("git.log")).toContain("ls-remote --exit-code origin refs/heads/main");
    expect(log("curl.log")).toBe("");
    expect(log("ssh.log")).toContain("-O exit");
  });
  it.each([
    ["git fails", sha, 128],
    ["main is not listed", "", 0],
  ])("fails without deploying when %s", (_, head, code) => {
    remote(head, code);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("::error::");
    expect(log("curl.log")).toBe("");
  });
  it("fails without deploying when the tested commit is unknown", () => {
    const result = run({ GITHUB_SHA: "" });
    expect(result.status).toBe(1);
    expect(log("curl.log")).toBe("");
  });
  it("fails when Coolify does not create a deployment", () => {
    for (const deploy of ['{"deployments":[{"message":"Unauthorized"}]}', "no es json"]) {
      api({ deploy });
      expect(run().status).toBe(1);
    }
  });
  it.each(["failed", "cancelled-by-user", "skipped"])("fails when the deployment ends as %s", (status) => {
    api({ statuses: ["in_progress", status] });
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout).toContain(status);
    expect(log("ssh.log")).toContain("-O exit");
  });
  it("gives up after repeated query errors", () => {
    api({ statuses: ["error"] });
    expect(run().status).toBe(1);
    expect(log("curl.log").match(/deployments\/dep1/g)).toHaveLength(5);
  });
  it("gives up on a deployment that never ends", () => {
    stub("node", `cat > /dev/null\ncase "$3" in\n  status) printf in_progress ;;\n  *) printf dep1 ;;\nesac`);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("no terminó a tiempo");
  }, 60_000);
  it("fails when the site does not answer", () => {
    api({ site: 22 });
    expect(run().status).toBe(1);
  });
});
