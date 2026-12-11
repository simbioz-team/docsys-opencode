import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { ensureWorktreeInclude, writeDocsysHome } from "../src/config.ts"

function project({ config = true, worktreeinclude = null } = {}) {
  const root = mkdtempSync(join(tmpdir(), "docsys-home-"))
  if (config) {
    mkdirSync(join(root, ".opencode"), { recursive: true })
    writeFileSync(join(root, ".opencode", "doc-config.json"), "{}\n", "utf8")
  }
  if (worktreeinclude !== null) {
    writeFileSync(join(root, ".worktreeinclude"), worktreeinclude, "utf8")
  }
  return root
}

function cleanup(root) {
  rmSync(root, { recursive: true, force: true })
}

test("пишет фактический путь, если docsys развёрнут", () => {
  const root = project()
  try {
    assert.equal(writeDocsysHome(root, "/opt/opencode/docsys-opencode"), true)
    assert.equal(
      readFileSync(join(root, ".opencode", "docsys-home"), "utf8"),
      "/opt/opencode/docsys-opencode\n",
    )
  } finally {
    cleanup(root)
  }
})

test("повторный запуск идемпотентен", () => {
  const root = project()
  try {
    assert.equal(writeDocsysHome(root, "/opt/opencode/docsys-opencode"), true)
    assert.equal(writeDocsysHome(root, "/opt/opencode/docsys-opencode"), false)
    assert.equal(
      readFileSync(join(root, ".opencode", "docsys-home"), "utf8"),
      "/opt/opencode/docsys-opencode\n",
    )
  } finally {
    cleanup(root)
  }
})

test("обновляет устаревший путь после обновления плагина", () => {
  const root = project()
  try {
    mkdirSync(join(root, ".opencode"), { recursive: true })
    writeFileSync(join(root, ".opencode", "docsys-home"), "/old/cache/docsys-opencode\n", "utf8")
    assert.equal(writeDocsysHome(root, "/new/cache/docsys-opencode"), true)
    assert.equal(
      readFileSync(join(root, ".opencode", "docsys-home"), "utf8"),
      "/new/cache/docsys-opencode\n",
    )
  } finally {
    cleanup(root)
  }
})

test("no-op без .opencode/doc-config.json", () => {
  const root = project({ config: false, worktreeinclude: ".env\n" })
  try {
    assert.equal(writeDocsysHome(root, "/opt/opencode/docsys-opencode"), false)
    assert.equal(existsSync(join(root, ".opencode", "docsys-home")), false)
    assert.equal(ensureWorktreeInclude(root), false)
    assert.equal(readFileSync(join(root, ".worktreeinclude"), "utf8"), ".env\n")
  } finally {
    cleanup(root)
  }
})

test("пустой путь не затирает файл", () => {
  const root = project()
  try {
    assert.equal(writeDocsysHome(root, ""), false)
    assert.equal(writeDocsysHome(root, "   "), false)
    assert.equal(existsSync(join(root, ".opencode", "docsys-home")), false)
  } finally {
    cleanup(root)
  }
})

test("добавляет строку в .worktreeinclude один раз", () => {
  const root = project({ worktreeinclude: ".env\n" })
  try {
    assert.equal(ensureWorktreeInclude(root), true)
    assert.equal(ensureWorktreeInclude(root), false)
    assert.equal(
      readFileSync(join(root, ".worktreeinclude"), "utf8"),
      ".env\n.opencode/docsys-home\n",
    )
  } finally {
    cleanup(root)
  }
})

test("не создаёт .worktreeinclude, если его не было", () => {
  const root = project()
  try {
    assert.equal(ensureWorktreeInclude(root), false)
    assert.equal(existsSync(join(root, ".worktreeinclude")), false)
  } finally {
    cleanup(root)
  }
})
