import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

export interface CommandSource {
  name: string
  description: string
  body: string
  path: string
}

export interface SkillSource {
  id: string
  name: string
  description: string
  body: string
  path: string
}

interface Frontmatter {
  front: Record<string, string>
  body: string
}

export function parseFrontmatter(text: string): Frontmatter {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) return { front: {}, body: text }
  const front: Record<string, string> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (kv) front[kv[1]] = kv[2].trim()
  }
  return { front, body: match[2] }
}

export function renderCommand(body: string, pluginRoot: string, args: string): string {
  let text = body
    .replaceAll("${DOCSYS_ROOT}", pluginRoot)
    .replaceAll("${DOCSYS_HOME}", pluginRoot)

  const trimmed = args.trim()
  if (text.includes("$ARGUMENTS")) {
    text = text.replaceAll("$ARGUMENTS", trimmed)
  } else if (trimmed) {
    text = `${text.trimEnd()}\n\nАргументы: ${trimmed}`
  }
  return text.trim()
}

export function loadCommands(pluginRoot: string): CommandSource[] {
  const dir = join(pluginRoot, "commands")
  let files: string[] = []
  try {
    files = readdirSync(dir)
      .filter((name) => name.endsWith(".md"))
      .sort()
  } catch {
    return []
  }

  return files
    .map((file) => {
      const path = join(dir, file)
      try {
        if (!statSync(path).isFile()) return undefined
        const { front, body } = parseFrontmatter(readFileSync(path, "utf8"))
        const name = file.replace(/\.md$/, "")
        return {
          name,
          description: front.description || name,
          body,
          path,
        } satisfies CommandSource
      } catch {
        return undefined
      }
    })
    .filter((command): command is CommandSource => Boolean(command))
}

export function loadDocSystemSkill(pluginRoot: string): SkillSource | undefined {
  const path = join(pluginRoot, "skills", "doc-system", "SKILL.md")
  try {
    const { front, body } = parseFrontmatter(readFileSync(path, "utf8"))
    return {
      id: "docsys-doc-system",
      name: front.name || "doc-system",
      description: front.description || "Система документации docsys",
      body: body.trim(),
      path,
    }
  } catch {
    return undefined
  }
}
