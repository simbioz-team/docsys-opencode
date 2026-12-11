"""`release_check.py`: main — выпущенное состояние, HEAD ровно на теге v<version>.

Правило проверяется машиной, поэтому у него есть проба: скрипт, который
никто не прогоняет, ничего не сторожит.
"""

from __future__ import annotations

import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
PLUGIN = HERE.parent
SCRIPT = PLUGIN / "scripts" / "release_check.py"

VERSION = "0.1.0"


def git(repo: pathlib.Path, *args: str) -> str:
    done = subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        text=True,
    )
    if done.returncode != 0:
        raise AssertionError(f"git {' '.join(args)}: {done.stderr}")
    return done.stdout.strip()


class ReleaseCheck(unittest.TestCase):
    def repo(self, version: str = VERSION) -> pathlib.Path:
        """Репозиторий с одним коммитом и package.json нужной версии."""
        tmp = pathlib.Path(tempfile.mkdtemp(prefix="release-check-"))
        self.addCleanup(lambda: subprocess.run(["rm", "-rf", str(tmp)]))
        git(tmp, "init", "-q")
        git(tmp, "config", "user.email", "t@t")
        git(tmp, "config", "user.name", "t")
        (tmp / "package.json").write_text(
            json.dumps({"name": "x", "version": version}), encoding="utf-8"
        )
        git(tmp, "add", "package.json")
        git(tmp, "commit", "-qm", "init")
        return tmp

    def check(self, repo: pathlib.Path) -> subprocess.CompletedProcess:
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--root", str(repo)],
            capture_output=True,
            text=True,
        )

    def test_head_on_tag_passes(self):
        repo = self.repo()
        git(repo, "tag", f"v{VERSION}")
        done = self.check(repo)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn(f"{VERSION} = v{VERSION}", done.stdout)

    def test_annotated_tag_passes(self):
        repo = self.repo()
        git(repo, "tag", "-a", f"v{VERSION}", "-m", VERSION)
        done = self.check(repo)
        self.assertEqual(done.returncode, 0, done.stderr)

    def test_commit_after_tag_fails(self):
        repo = self.repo()
        git(repo, "tag", f"v{VERSION}")
        (repo / "later.txt").write_text("x", encoding="utf-8")
        git(repo, "add", "later.txt")
        git(repo, "commit", "-qm", "later")
        done = self.check(repo)
        self.assertEqual(done.returncode, 1)
        self.assertIn(f"не на теге v{VERSION}", done.stderr)

    def test_missing_tag_fails(self):
        repo = self.repo()
        done = self.check(repo)
        self.assertEqual(done.returncode, 1)
        self.assertIn(f"тега v{VERSION} нет", done.stderr)

    def test_tag_of_other_version_fails(self):
        repo = self.repo()
        git(repo, "tag", "v9.9.9")
        done = self.check(repo)
        self.assertEqual(done.returncode, 1)
        self.assertIn(f"тега v{VERSION} нет", done.stderr)

    def test_missing_version_fails(self):
        repo = self.repo()
        (repo / "package.json").write_text('{"name": "x"}', encoding="utf-8")
        done = self.check(repo)
        self.assertEqual(done.returncode, 1)
        self.assertIn("нет строки version", done.stderr)

    def test_no_manifest_fails(self):
        repo = self.repo()
        (repo / "package.json").unlink()
        done = self.check(repo)
        self.assertEqual(done.returncode, 1)
        self.assertIn("package.json", done.stderr)


if __name__ == "__main__":
    unittest.main()
