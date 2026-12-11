"""Контракт OpenCode-порта: пути .opencode и отсутствие клодовских остатков."""

from __future__ import annotations

import json
import os
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "scripts"))

import docs_lib as lib  # noqa: E402

COMMAND_NAMES = {
    "doc-init", "doc-new", "doc-update", "doc-sync",
    "doc-search", "doc-validate", "doc-audit", "doc-publish",
}


class CommandContract(unittest.TestCase):
    def test_all_commands_present(self):
        names = {p.stem for p in (ROOT / "commands").glob("*.md")}
        self.assertEqual(names, COMMAND_NAMES)

    def test_frontmatter_has_description_and_no_claude_flag(self):
        for path in (ROOT / "commands").glob("*.md"):
            text = path.read_text(encoding="utf-8")
            self.assertRegex(text, r"\A---\n(?:.|\n)*?description:", path.name)
            self.assertNotIn("disable-model-invocation", text, path.name)

    def test_no_claude_paths_in_operational_files(self):
        patterns = (".claude", "CLAUDE_PLUGIN_ROOT", "CLAUDE_PROJECT_DIR",
                    "disable-model-invocation")
        for folder in ("commands", "skills", "scripts", "src"):
            for path in (ROOT / folder).rglob("*"):
                if not path.is_file() or path.suffix not in {".md", ".py", ".sh", ".ts"}:
                    continue
                text = path.read_text(encoding="utf-8", errors="replace")
                for pattern in patterns:
                    self.assertNotIn(pattern, text, f"{path}: {pattern}")

    def test_doc_init_mentions_worktree_include(self):
        text = (ROOT / "commands" / "doc-init.md").read_text(encoding="utf-8")
        self.assertIn(".worktreeinclude", text)
        self.assertIn(".opencode/docsys-home", text)


class ConfigPath(unittest.TestCase):
    def test_config_rel(self):
        self.assertEqual(lib.CONFIG_REL, ".opencode/doc-config.json")

    def test_find_root_uses_opencode_config(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            (root / ".git").mkdir()
            (root / ".opencode").mkdir()
            (root / ".opencode" / "doc-config.json").write_text("{}", encoding="utf-8")
            nested = root / "docs" / "a"
            nested.mkdir(parents=True)
            self.assertEqual(lib.find_root(nested), root)


class HookWithoutEnv(unittest.TestCase):
    """Скрипт находит корень плагина сам: check.sh и pre-commit могут звать его без env."""

    def test_rebuild_without_docsys_home(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            (root / ".opencode").mkdir()
            (root / ".opencode" / "doc-config.json").write_text(json.dumps({
                "docs_dir": "docs",
                "types": [{"name": "overview", "template": "overview.md",
                           "path": "docs/{slug}.md"}],
                "exclude": ["docs/INDEX.md", "docs/TAGS.md"],
            }), encoding="utf-8")
            (root / "docs").mkdir()
            (root / "docs" / "a.md").write_text(
                "---\ntitle: A\ntype: overview\nstatus: active\nupdated: 2026-12-10\n"
                "tags: [a]\nsummary: Документ A\n---\nтело\n",
                encoding="utf-8",
            )
            payload = json.dumps({
                "tool_input": {"file_path": str(root / "docs" / "a.md")},
                "cwd": str(root),
            })
            env = {k: v for k, v in os.environ.items() if k != "DOCSYS_HOME"}
            result = subprocess.run(
                ["bash", str(ROOT / "scripts" / "on-doc-edit.sh")],
                input=payload, text=True, env=env, capture_output=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("docs/a.md", (root / "docs" / "TAGS.md").read_text(encoding="utf-8"))


class PackageContract(unittest.TestCase):
    def test_package_exports_server_and_files(self):
        data = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(data["exports"]["."], "./src/server.ts")
        for folder in ("src", "commands", "skills", "templates"):
            self.assertIn(folder, data["files"])
        self.assertIn("scripts/*.py", data["files"])
        self.assertIn("scripts/*.sh", data["files"])
        self.assertRegex(data["version"], r"^\d+\.\d+\.\d+$")

    def test_server_registers_commands_and_hook(self):
        text = (ROOT / "src" / "server.ts").read_text(encoding="utf-8")
        self.assertIn("ctx.command.transform", text)
        self.assertIn("ctx.skill.transform", text)
        self.assertIn('ctx.tool.hook("execute.after"', text)
        self.assertIn('ctx.shell.hook("create.before"', text)


if __name__ == "__main__":
    unittest.main()
