import { execFile } from "child_process";
import { homedir, tmpdir } from "os";
import path from "path";

import { Config } from "@/core/config";

import { AiEngine } from "./ai";

/**
 * Where the installers put the CLI. VS Code does not always know the `PATH` of
 * the shell.
 */
const getPath = () =>
  [
    process.env.PATH,
    path.join(homedir(), ".local/bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
  ]
    .filter(Boolean)
    .join(path.delimiter);

/** Reads the output of `claude --output-format json`. */
export function parseOutput(output: string): string {
  const { is_error: isError, result } = JSON.parse(output) as {
    is_error?: boolean;
    result?: unknown;
  };
  if (isError || typeof result !== "string")
    throw new Error(`Claude: ${String(result ?? "no answer")}`);
  return result;
}

/** Translates with the `claude` CLI, and the account that it is logged in to. */
export class ClaudeTranslate extends AiEngine {
  protected async ask(system: string, prompt: string, signal?: AbortSignal) {
    const args = [
      ...["-p", "--output-format", "json"],
      ...[`--model=${Config.claudeModel}`, "--effort", "low"],
      ...["--system-prompt", system],
      // only the prompt: no tools, settings or skills of the user
      ...["--tools", "", "--strict-mcp-config", "--setting-sources", ""],
      ...["--disable-slash-commands", "--no-session-persistence"],
    ];
    const output = await new Promise<string>((resolve, reject) => {
      const child = execFile(
        Config.claudePath,
        args,
        {
          // not in the project, so that its files are not read
          cwd: tmpdir(),
          env: {
            ...process.env,
            PATH: getPath(),
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          },
          maxBuffer: 10 * 1024 * 1024,
          signal,
        },
        (error, stdout) => {
          // it also answers with JSON when something is wrong, like no login
          if (error && !stdout.startsWith("{")) reject(error);
          else resolve(stdout);
        },
      );
      // not an argument, those have a limit. An error is in the callback too.
      child.stdin?.on("error", () => undefined);
      child.stdin?.end(prompt);
    });
    return parseOutput(output);
  }
}
