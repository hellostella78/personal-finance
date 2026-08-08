import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = process.cwd();
const expoHome = resolve(projectRoot, ".expo-home");
const expoCli = resolve(projectRoot, "node_modules", "expo", "bin", "cli");

mkdirSync(expoHome, { recursive: true });

const child = spawn(process.execPath, [expoCli, ...process.argv.slice(2)], {
  env: {
    ...process.env,
    __UNSAFE_EXPO_HOME_DIRECTORY: expoHome,
    EXPO_NO_TELEMETRY: "1",
  },
  stdio: "inherit",
});

child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
