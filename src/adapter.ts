import { spawn } from "node:child_process"
import { extname } from "node:path"

export interface RunResult {
  code: number
  stdout: string
  stderr: string
  timedOut: boolean
}

export interface RunOptions {
  cwd: string
  env?: Record<string, string | undefined>
  timeoutMs?: number
  input?: string
  args?: string[]
}

/** Запустить скрипт плагина с JSON-полезной нагрузкой на stdin. */
export function runScript(script: string, options: RunOptions): Promise<RunResult> {
  const ext = extname(script)
  const command = ext === ".py" ? "python3" : "bash"
  return new Promise((resolve) => {
    const child = spawn(command, [script, ...(options.args ?? [])], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ["pipe", "pipe", "pipe"],
    })
    let stdout = ""
    let stderr = ""
    let timedOut = false
    const timer =
      options.timeoutMs && options.timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true
            child.kill("SIGKILL")
          }, options.timeoutMs)
        : undefined

    child.stdout.on("data", (chunk) => (stdout += String(chunk)))
    child.stderr.on("data", (chunk) => (stderr += String(chunk)))
    child.on("error", (error) => {
      if (timer) clearTimeout(timer)
      resolve({ code: 127, stdout, stderr: stderr + String(error), timedOut })
    })
    child.on("close", (code) => {
      if (timer) clearTimeout(timer)
      resolve({ code: code ?? 1, stdout, stderr, timedOut })
    })
    child.stdin.end(options.input ?? "")
  })
}

/**
 * OpenCode называет поля иначе, чем Claude Code: путь — `path`, патч —
 * `patchText`. Клодовские скрипты ждут `tool_input.file_path`, поэтому
 * синтезируем привычный им JSON.
 */
export function toolPaths(tool: string, input: unknown): string[] {
  const value = (input ?? {}) as Record<string, unknown>
  if (tool === "patch") {
    const paths = String(value.patchText ?? "")
      .split("\n")
      .map((line) => line.match(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/)?.[1])
      .filter((path): path is string => Boolean(path))
    return paths.length ? paths : [String(value.path ?? "")]
  }
  const path = String(value.path ?? value.filePath ?? value.file_path ?? "")
  return path ? [path] : []
}

/** Добавить сообщение хука в результат инструмента, не ломая его ответ. */
export function appendText(event: { result?: unknown }, text: string): void {
  if (!text.trim()) return
  const result = event.result as { content?: unknown } | undefined
  if (!result || typeof result !== "object") return
  const content = result.content
  try {
    if (Array.isArray(content)) {
      content.push({ type: "text", text })
    } else if (typeof content === "string") {
      result.content = content ? `${content}\n\n${text}` : text
    } else {
      result.content = [{ type: "text", text }]
    }
  } catch {
    // Результат может быть заморожен; сообщение хука не должно ломать вызов.
  }
}
