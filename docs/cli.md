# CLI reference

Run `genealib COMMAND --help` for the installed version's syntax. Use `python -m genealib` in place of `genealib` to select a Python environment. Put all input paths together, in order, after the command. Quote paths and names containing spaces. The examples use a POSIX shell from the checkout root. In PowerShell, join continued lines and remove the trailing backslashes.

| Command | Default action | Python counterpart |
| --- | --- | --- |
| `validate` | Check links and print record counts | `validate` |
| `tree` | Print a JSON report to standard output | `tree_data`, `export_tree` |
| `graphic` | Render PNG, SVG, PDF or an editable draft | `export_graphic` |
| `view` | Save an HTML tree and ask the default browser to open it | `view` |
| `map` | Requires a destination or a prompt | `map_data`, `export_map`, `map_coordinate_prompt` |

The [option tables](options.md) list every flag, default, allowed scope and Python equivalent. See [report fields](reports.md) for the JSON structure. Use `-h` or `--help` on the top-level command or any subcommand.

For a legacy file labeled ANSEL, verify how the names are spelled and [confirm the encoding](options.md#legacy-files) with `--encoding ansel` or `--encoding windows-1252`. Use `--encoding utf-8` for a mislabeled UTF-8 file. The same flag works with every command that reads GEDCOM.

## validate

```text
genealib validate FILE [FILE ...] [--encoding ENCODING ...]
```

```sh
genealib validate examples/demo.ged
genealib validate examples/royals/britain.ged examples/royals/spain.ged
```

The first prints `Validated 8 people and 3 family groups.` The second validates the combined import and counts shared records once. To isolate a broken reference, validate the files one at a time. Requires Node.js 18+. The check covers structure and record links. It cannot establish historical accuracy or decide whether two people are the same.

## tree

```text
genealib tree FILE [FILE ...] [selection] [search] [display] [--data PATH.json] [-o PATH]
```

Choose destinations according to what you want to consume.

| Arguments | Standard output | Files |
| --- | --- | --- |
| Neither destination | UTF-8 JSON report | None |
| `--data branch.json` | Save confirmation | Report |
| `-o branch.html` | Save confirmation and HTML sharing reminder | Diagram or interactive page, based on extension |
| `--data branch.json -o branch.pdf` | Save confirmations | Report first, then diagram |

```sh
genealib tree examples/demo.ged --find Ruth
genealib tree examples/royals/britain.ged --search "Magna Carta" --data local/charter.json
genealib tree examples/kennedy/kennedy.ged \
  --compare "John F. Kennedy" "Robert F. Kennedy" --scope nearest \
  --no-partners --data local/siblings.json -o local/siblings.svg
```

`--find` restricts the report only. With `-o` alone there is no report to filter. `--search` finds keywords and can initialize the interactive search field. Neither flag selects a branch for export. Use `--focus` or `--compare` for that. With no output diagram, display and print settings have no effect.

Choose `.html` for an interactive tree and `.svg` or `.pdf` for a drawing. PDF and SVG tree rendering need Chrome or Chromium. Add `--print-mode` only for PDF. [Tree exports](user_guide/trees.md) covers media, paper and layout combinations.

In a detailed diagram with `--media DIR`, [linked records](user_guide/trees.md#documents-on-family-branches) appear as thumbnails by default (`--record-links thumbnails`). Use `--record-links icons` for small icons or `--record-links off` to hide them. These settings also work with `view`.

For a [large branch](user_guide/trees.md#read-a-large-branch), try aligned generations in HTML and paginated branches on paper.

```sh
genealib tree examples/demo.ged --focus "Leo Bellmere" --layout generations --highlight "Arthur Bellmere" -o local/rows.html
genealib tree examples/demo.ged --focus "Leo Bellmere" --print-mode branches --paper a4 -o local/family-branches.pdf
```

For a 360-degree four-color [fan chart](user_guide/trees.md#fan) of one person’s ancestors, combine `--focus` with `--layout fan`. Scope defaults to `ancestors`, partners default off and generations default to `all`.

```sh
genealib tree examples/royals/spain.ged --focus "Felipe VI of Spain" --layout fan --generations 6 -o local/fan.pdf
```

## graphic

```text
genealib graphic FILE [FILE ...] [selection] [graphic options] -o PATH
```

Use a local Chrome or Chromium installation. The same [graphic editor](user_guide/sharing.md#make-a-graphic-in-the-viewer) renders both the preview and the file. The first example follows both surnames. The second shows two routes from Sargent Shriver to Andrew Shriver. The last two commands create and reopen a draft.

```sh
genealib graphic examples/demo.ged --compare "Leo Bellmere" "Ruth Mercer" --partners -o local/cousins.png
genealib graphic examples/kennedy/kennedy.ged --compare "Sargent Shriver" "Andrew Shriver" --layout paths -o local/routes.svg
genealib graphic examples/demo.ged --focus "Leo Bellmere" --scope ancestors --width 125 -o local/branch.json
genealib graphic examples/demo.ged --config local/branch.json --title "Leo’s ancestors" -o local/branch.pdf
```

For a draft prepared in the browser, pass the same GEDCOM files in order, repeat any matching and privacy choices and supply the media directory if needed. The draft supplies its language. See [graphic options](options.md#graphics) for masks, card edits and documents.

## view

```text
genealib view FILE [FILE ...] [selection] [display] [--no-open] [-o PATH.html]
```

```sh
genealib view examples/kennedy/kennedy.ged --no-open \
  --focus "Bobby Shriver" --scope chrY-chrMT --no-compact \
  --selection-only -o local/lines.html
```

Omit `--no-open` to launch the saved page. If the system cannot open a browser, Genealib reports the saved path so you can open it manually. The default path is `local/<first-input-stem>.html` under the current directory. A privacy mode adds `-filtered` or `-anonymized` before the extension.

Use `tree -o file.html` for an explicit path without launching a browser. Only `tree` accepts `--find`, `--data` and print settings. Both accept the [same tree selection and display options](options.md).

## map

```text
genealib map FILE [FILE ...] [selection] [map filters] [-o PATH] [--data PATH.json] [--export-missing PATH.json]
genealib map --prompt {json,gedcom} [--language CODE]
```

```sh
genealib map examples/royals/spain.ged --event BIRT \
  --century 18 --data local/births.json -o local/births.pdf
genealib map examples/royals/spain.ged --export-missing local/places.json
genealib map --prompt json --language en
```

A report needs `--data`. Use `--export-missing` for a separate array of locations. You can combine both with an export. `--prompt` prints instructions without a GEDCOM or a network request. If you combine it with a destination, supply the GEDCOM as usual.

SVG and PDF use the embedded renderer. HTML includes the full family data and opens at the chosen map. `--place '?'` matches unlocated events and normally goes with `--data`. Such events cannot draw pins. See [map filters and coordinates](user_guide/maps.md).

## Files, errors and automation

- Use distinct paths for inputs, reports, missing places and drawings. Report and location filenames must end in `.json`. Parent directories are created. Existing destinations can be replaced.
- An earlier output can remain if a later one fails. Check the exit status before using any file. For automated batches, give every run a fresh output directory.
- Exit `0` means success, including an empty report or help. Exit `2` means argument parsing failed, for example a missing value or conflicting switches. Exit `1` indicates an input, configuration, dependency or rendering failure. Read standard error for the reason.
- Skipped coordinate rows can produce a warning on standard error when writing a report or missing-place list. Check `skipped` even after success. [Troubleshooting](troubleshooting.md) gives recovery steps.
- For machine input, parse only the stdout of `tree` with neither destination. For other operations read the named JSON file or use the [Python API](api.md).
