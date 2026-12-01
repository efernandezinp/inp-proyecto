import { spawn } from "node:child_process";

const mode = process.argv[2] === "preview" ? "preview" : "dev";
const processes = [
  spawn(process.execPath, ["backend/server.mjs"], { stdio: "inherit" }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js", mode, "--host", "0.0.0.0", "--port", "5173"], { stdio: "inherit" }),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill();
  process.exitCode = code;
}
for (const child of processes) child.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`Un proceso terminó con código ${code}.`);
    stop(code);
  }
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
