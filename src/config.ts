import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

/** Корень пакета плагина: здесь лежат scripts/, templates/ и commands/. */
export const PLUGIN_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)))

export const CONFIG_REL = ".opencode/doc-config.json"
export const DOCSYS_HOME_REL = ".opencode/docsys-home"
export const WORKTREE_INCLUDE_REL = ".worktreeinclude"

export function configPath(root: string): string {
  return join(root, CONFIG_REL)
}

/** Есть ли в проекте развёрнутая система документации. */
export function hasConfig(root: string): boolean {
  return existsSync(configPath(root))
}

/**
 * Записать фактический корень пакета в `.opencode/docsys-home`.
 *
 * Это указатель для `check.sh` вне сессии OpenCode: после обновления плагина
 * путь в кэше меняется, и старый файл начинает врать. Пишем только в проекте,
 * где docsys развёрнут, и только непустое значение. Повторный запуск с тем же
 * путём ничего не меняет.
 */
export function writeDocsysHome(root: string, pluginRoot: string): boolean {
  const value = pluginRoot.trim()
  if (!value || !hasConfig(root)) return false

  const target = join(root, DOCSYS_HOME_REL)
  try {
    if (existsSync(target) && readFileSync(target, "utf8").trim() === value) {
      return false
    }
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, `${value}\n`, "utf8")
    return true
  } catch {
    return false
  }
}

/**
 * Добавить `.opencode/docsys-home` в существующий `.worktreeinclude`.
 *
 * Новое рабочее дерево копирует только перечисленные здесь файлы. Без строки
 * указатель в worktree отсутствует, и гейт падает на «docsys не найден», хотя
 * основной checkout зелёный.
 *
 * Файл `.worktreeinclude` не создаём: его наличие — решение проекта. Нет
 * docsys в проекте — не трогаем и его.
 */
export function ensureWorktreeInclude(root: string): boolean {
  if (!hasConfig(root)) return false

  const file = join(root, WORKTREE_INCLUDE_REL)
  if (!existsSync(file)) return false

  try {
    const text = readFileSync(file, "utf8")
    const present = text.split(/\r?\n/).some((line) => line.trim() === DOCSYS_HOME_REL)
    if (present) return false

    const separator = text.length > 0 && !text.endsWith("\n") ? "\n" : ""
    writeFileSync(file, `${text}${separator}${DOCSYS_HOME_REL}\n`, "utf8")
    return true
  } catch {
    return false
  }
}
