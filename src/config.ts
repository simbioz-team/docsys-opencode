import { existsSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

/** Корень пакета плагина: здесь лежат scripts/, templates/ и commands/. */
export const PLUGIN_ROOT = fileURLToPath(new URL("..", import.meta.url))

export const CONFIG_REL = ".opencode/doc-config.json"

export function configPath(root: string): string {
  return join(root, CONFIG_REL)
}

/** Есть ли в проекте развёрнутая система документации. */
export function hasConfig(root: string): boolean {
  return existsSync(configPath(root))
}
