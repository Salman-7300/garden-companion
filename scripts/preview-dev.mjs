import { spawn } from "node:child_process";
import { resolve } from "node:path";

const forwardedArgs = process.argv.slice(2).filter((argument) => argument !== "--strictPort").map((argument) => argument === "--host" ? "--hostname" : argument);
const nextCli = resolve("node_modules/next/dist/bin/next");
const child = spawn(process.execPath, [nextCli, "dev", ...forwardedArgs], { stdio: "inherit", env: process.env });

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});

child.on("error", (error) => {
  console.error("Next.js konnte nicht gestartet werden.", error.message);
  process.exit(1);
});
