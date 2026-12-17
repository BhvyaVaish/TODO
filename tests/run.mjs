import { spawnSync } from "node:child_process";

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32" && cmd === "npx"
  });
  if (r.error) {
    console.error(r.error);
    process.exit(1);
  }
  if (r.status !== 0) process.exit(r.status ?? 1);
};

run("npx", ["vite", "build"]);
run("npx", ["vite", "build", "--config", "tests/vite.test.config.js"]);
run(process.execPath, ["tests/sync.test.mjs"]);
run(process.execPath, ["tests/app.test.mjs"]);
run(process.execPath, ["--no-warnings", "tests/server.test.mjs"]);
