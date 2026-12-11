import { Plugin } from "@opencode/plugin"
import { join } from "node:path"
import { appendText, runScript, toolPaths } from "./adapter.js"
import { loadCommands, loadDocSystemSkill, renderCommand } from "./commands.js"
import { ensureWorktreeInclude, hasConfig, PLUGIN_ROOT, writeDocsysHome } from "./config.js"

type Queue = Map<string, Promise<void>>

export default Plugin.define({
  id: "docsys",
  async setup(ctx) {
    const pluginRoot = PLUGIN_ROOT

    // Автономная установка: check.sh вне OpenCode читает путь из
    // .opencode/docsys-home. Обновление плагина меняет путь в кэше, поэтому
    // обновляем указатель при каждом старте. Без .opencode/doc-config.json
    // ничего не пишем — плагин может стоять на проекте без docsys.
    writeDocsysHome(ctx.location.directory, pluginRoot)
    ensureWorktreeInclude(ctx.location.directory)

    // Дочерние shell-процессы — команды, гейты, скрипты — видят, где лежит
    // плагин. Это же значение /doc-init записывает в .opencode/docsys-home
    // для check.sh, который запускают вне OpenCode.
    await ctx.shell.hook("create.before", (event) => {
      event.env.DOCSYS_HOME = pluginRoot
      event.env.DOCSYS_PROJECT_DIR = event.cwd
    })

    // execute.after: правка документа пересобирает реестры. Фильтруем по
    // каталогу сессии, а не по ctx.location: в worktree они разные.
    const queues: Queue = new Map()
    const enqueue = (root: string, job: () => Promise<void>): Promise<void> => {
      const previous = queues.get(root) ?? Promise.resolve()
      const next = previous.then(job, job)
      queues.set(root, next)
      void next.finally(() => {
        if (queues.get(root) === next) queues.delete(root)
      })
      return next
    }

    await ctx.tool.hook("execute.after", async (event) => {
      if (!["edit", "write", "patch"].includes(event.tool)) return
      if (event.status !== "completed") return

      let session
      try {
        session = await ctx.session.get({ sessionID: event.sessionID })
      } catch {
        return
      }
      if (ctx.location.project?.id && session.projectID !== ctx.location.project.id) return

      const root = session.location.directory
      if (!hasConfig(root)) return

      const paths = toolPaths(event.tool, event.input).filter((path) => path.endsWith(".md"))
      if (!paths.length) return

      let output = ""
      await enqueue(root, async () => {
        for (const path of paths) {
          const result = await runScript(join(pluginRoot, "scripts", "on-doc-edit.sh"), {
            cwd: root,
            input: JSON.stringify({
              tool_name: event.tool,
              tool_input: { file_path: path },
              cwd: root,
            }),
            env: { DOCSYS_HOME: pluginRoot },
            timeoutMs: 60_000,
          })
          if (result.stdout.trim()) output += result.stdout
        }
      })
      appendText(event, output)
    })

    // Команды не копируются в проект: регистрируются из пакета. Так версия
    // команд всегда совпадает с версией скриптов.
    const commands = loadCommands(pluginRoot)
    if (commands.length) {
      await ctx.command.transform((editor) => {
        for (const command of commands) {
          editor.add({
            name: command.name,
            description: command.description,
            execute: async ({ sessionID, prompt, delivery }) => {
              const text = renderCommand(command.body, pluginRoot, prompt.text ?? "")
              await ctx.session.prompt({ ...prompt, sessionID, text, delivery })
            },
          })
        }
      })
    }

    const skill = loadDocSystemSkill(pluginRoot)
    if (skill) {
      await ctx.skill.transform((editor) => {
        editor.add({
          id: skill.id,
          name: skill.name,
          description: skill.description,
          path: skill.path,
          content: skill.body,
          autoinvoke: true,
        } as any)
      })
    }
  },
})
