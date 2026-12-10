---
description: Развернуть систему документации в проекте — конфиг, каталоги, реестры, гейт
---

Разверни систему документации в текущем проекте OpenCode.

## Шаг 1. Проект OpenCode

Проверь, что проект настроен под OpenCode: есть `.opencode/opencode.jsonc`,
`.opencode/opencode.json`, `opencode.jsonc` или `opencode.json`. Нет — скажи,
что сначала ставится плагин OpenCode и создаётся конфиг проекта, и остановись.

Проверь, что плагин есть в `plugins`:

```jsonc
{ "plugins": ["github:simbioz-team/docsys-opencode"] }
```

Локальная разработка — абсолютный путь:

```jsonc
{ "plugins": ["/path/to/docsys-opencode"] }
```

Если записи нет, покажи фрагмент и предложи добавить. JSONC может содержать
комментарии — правь точечно, не пересобирай файл целиком. Если плагин уже
загружен глобально, запись в проекте всё равно нужна: её увидят коллеги и CI.

## Шаг 2. Конфиг

Если `.opencode/doc-config.json` уже есть — покажи его и спроси, что менять.
Иначе создай, предварительно спросив: корневой каталог документации (по умолчанию
`docs`) и какие типы документов нужны.

```json
{
  "version": "1.0",
  "docs_dir": "docs",
  "registries": { "index": "docs/INDEX.md", "tags": "docs/TAGS.md", "index_limit": 0 },
  "statuses": ["active", "draft", "deprecated", "superseded", "archived"],
  "tiers": ["foundation", "feature", "feature-derived"],
  "types": [
    { "name": "adr",         "template": "adr.md",         "path": "docs/decisions/adr-{NNN}-{slug}.md" },
    { "name": "overview",    "template": "overview.md",    "path": "docs/architecture/{slug}.md" },
    { "name": "design",      "template": "design.md",      "path": "docs/architecture/{slug}.md" },
    { "name": "requirement", "template": "requirement.md", "path": "docs/requirements/{slug}.md" },
    { "name": "research",    "template": "research.md",    "path": "docs/research/{slug}.md" },
    { "name": "reference",   "template": "reference.md",   "path": "docs/reference/{slug}.md" },
    { "name": "explainer",   "template": "explainer.md",   "path": "docs/explainers/{slug}.md" },
    { "name": "source",      "template": "source.md",      "path": "docs/sources/{slug}.md" },
    { "name": "frame",       "template": "frame.md",       "path": "docs/{slug}.md" },
    { "name": "product",     "template": "frame.md",       "path": "docs/product/{slug}.md" }
  ],
  "exclude": ["docs/INDEX.md", "docs/TAGS.md", "docs/decisions/adr-0000-template.md"]
}
```

`index_limit: 0` — показывать в INDEX.md все документы. Поставь число, когда их
станет столько, что таблица перестанет читаться.

Типы `frame` и `product` — документы рамок: конституция, стек, раскладка,
миссия, дорожная карта, словарь. Они отличаются от остальных тем, что
**поставляются каркасом уже созданными**, со слотами вместо содержания.
`/doc-new` для них не нужен — их заполняют на месте, по вопросам этапа.
Различаются только местом: `product` лежит в `docs/product/`, `frame` — в
корне `docs/`.

Спеки (speckit раскладывает их в `specs/NNN-slug/spec.md`) — если они в
проекте есть, спроси, считать ли их документами. Да — добавь тип и
дополнительный корень:

```json
"types": [ …, { "name": "spec", "template": "spec.md", "path": "specs/{NNN}-{slug}/spec.md" } ],
"extra_roots": [ { "glob": "specs/*/spec.md" } ]
```

Корень — шаблон файлов: `plan.md`, `tasks.md` рядом остаются рабочими
материалами. Существующим спекам понадобится frontmatter (`title`, `scope`,
`type: spec`, `status`, `updated`, `tags`, `summary`); статус переносится из
тела как есть, строка в теле удаляется. В умолчаниях типа нет: без спек он
лишний.

Тип `source` — принесённые снаружи материалы: бриф, ТЗ, расшифровка встречи.
Он не такой, как остальные: документ этого типа **не редактируется после
создания**, а поле `origin` обязательно — источник без указания, чей он и
когда написан, через полгода анонимка. Если проекту такое не нужно, тип можно
не заводить.

Выгрузка в Google Drive для сотрудников без доступа к репозиторию —
раздел `publish`. Спроси, нужна ли; да — настройка описана в `/doc-publish`.
Без раздела выгрузки нет.

### Попадёт ли конфиг в git

`.opencode/` обычно коммитится, но проверить надо:

```bash
git check-ignore -v .opencode/doc-config.json
```

Пусто — всё в порядке. Иначе вывод называет правило, и от него зависит выход:

- **Правило на сам каталог** (`.opencode`, `.opencode/`). Git не заходит внутрь
  исключённого каталога, поэтому `!.opencode/doc-config.json` **не сработает**.
  Два выхода: добавлять файлы через `git add -f` (уже отслеживаемые файлы
  ignore не трогает, но каждый **новый** — `doc-links-baseline.json`,
  `check.sh` — тоже придётся добавлять с `-f`, иначе он молча не попадёт в
  коммит), либо переписать правило на `.opencode/*` и добавить исключения
  `!.opencode/doc-config.json`, `!.opencode/doc-links-baseline.json`,
  `!.opencode/check.sh`.
- **Правило на содержимое** (`.opencode/*`, шаблон по имени). Хватит
  `!`-исключений из списка выше.

Скажи пользователю, что нашёл, и предложи выход. `.gitignore` без согласия не
правь.

Локальный указатель на плагин `.opencode/docsys-home` в git не нужен: это путь
конкретной машины. Добавь его в `.gitignore` (с согласия) — или объясни, что
CI задаёт `DOCSYS_HOME` сам.

## Шаг 3. Каталоги и реестры

Создай каталоги под типы из конфига. Собери реестры:

```bash
python3 "${DOCSYS_HOME}/scripts/rebuild_registries.py"
```

## Шаг 4. Подключение к гейту

Если в проекте есть `.opencode/check.sh` — добавь в него блок. Если
`check_docs.py` там уже упомянут, не дублируй блок.

```bash
# Проверка документации. DOCSYS_HOME задаёт CI;
# локально — путь из .opencode/docsys-home, который пишет /doc-init.
DOCSYS="${DOCSYS_HOME:-}"
[ -n "$DOCSYS" ] || DOCSYS="$(cat .opencode/docsys-home 2>/dev/null || true)"
# Плагин обновился — путь версии сменился. Ищем установленную копию.
if [ -z "$DOCSYS" ] || [ ! -f "$DOCSYS/scripts/check_docs.py" ]; then
  DOCSYS="$(find "${XDG_DATA_HOME:-$HOME/.local/share}/opencode" "$HOME/.config/opencode" \
    -path '*/docsys-opencode*/scripts/check_docs.py' 2>/dev/null \
    | sort -V | tail -1 | sed 's|/scripts/check_docs.py$||')"
fi
if [ -n "$DOCSYS" ] && [ -f "$DOCSYS/scripts/check_docs.py" ]; then
  python3 "$DOCSYS/scripts/check_docs.py" || exit 1
else
  echo "check.sh: docsys не найден. Задай DOCSYS_HOME или перезапусти /doc-init." >&2
  exit 1
fi
```

Запиши путь к плагину для локальных запусков check.sh — только если он
известен:

```bash
[ -n "$DOCSYS_HOME" ] && printf '%s\n' "$DOCSYS_HOME" > .opencode/docsys-home
```

Если у проекта есть `.worktreeinclude` — добавь туда `.opencode/docsys-home`
(с согласия человека). Без этого новое рабочее дерево агента не получит
указатель на docsys, и его гейт покраснеет на «docsys не найден», хотя в
основном checkout'е всё зелёное. Это уже случилось на живой задаче.

Почему не пропустить проверку молча, когда плагина нет: проект её объявил,
значит она часть контракта. Молчаливый пропуск даёт зелёный CI при
неработающей проверке — ровно то, ради чего гейты и заводят.

Нет `check.sh` — скажи об этом и предложи завести: без гейта проверки
документации никто не запустит.

### CI

В CI плагина нет — его ставят в OpenCode, а не в раннер. Стандарт —
неглубокий клон репозитория плагина по тегу и `DOCSYS_HOME` на корень пакета
(в нём `scripts/`). Для GitHub Actions — шаг до запуска `check.sh`:

```yaml
- name: docsys
  run: |
    git clone --depth 1 --branch v<версия> \
      https://github.com/simbioz-team/docsys-opencode "$RUNNER_TEMP/docsys-opencode"
    echo "DOCSYS_HOME=$RUNNER_TEMP/docsys-opencode" >> "$GITHUB_ENV"
```

`<версия>` — та, что стоит у разработчиков (`version` в `package.json`
плагина). Поднимают вместе с плагином: реестры детерминированы, и другая
версия сборки покажется расхождением.

Почему клон, а не копия `scripts/` в проекте: копия молча отстанет от
плагина. Не сабмодуль: трение у каждого разработчика ради одного шага CI.
Зависимостей у проверок нет, кроме `python3` и `git`, так что клон — весь шаг.

## Шаг 5. Ссылка из свода правил

Допиши в `AGENTS.md` раздел:

```markdown
## Документация
Навигация: `docs/INDEX.md` → конкретный документ. Полный список — `docs/TAGS.md`.
Реестры собираются скриптом, руками не править.
Новый документ — `/doc-new`, изменение — `/doc-update`.
```

## Итог

Покажи: что создано, сколько документов попало в реестры, подключён ли гейт.
