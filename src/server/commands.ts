import { execFile } from "node:child_process";
import type { CommandResult } from "../shared/types";
import { paths } from "./paths";

const nginxBin = process.env.PORT_ADMIN_NGINX_BIN || "nginx";
const frpcBin = process.env.PORT_ADMIN_FRPC_BIN || "frpc";

export function runCommand(command: string, args: string[], timeoutMs = 12000): Promise<CommandResult> {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: timeoutMs }, (error, stdout, stderr) => {
      const code =
        error && "code" in error && typeof error.code === "number"
          ? error.code
          : error
            ? 1
            : 0;

      resolve({
        ok: !error,
        command: [command, ...args].join(" "),
        stdout: stdout.toString(),
        stderr: stderr.toString(),
        code
      });
    });
  });
}

export async function verifyFrpc(): Promise<CommandResult> {
  return runCommand(frpcBin, ["verify", "-c", paths.frpcConfigFile]);
}

export async function testNginx(): Promise<CommandResult> {
  return runCommand(nginxBin, ["-t"]);
}

export async function reloadNginx(): Promise<CommandResult> {
  return runCommand(nginxBin, ["-s", "reload"]);
}
