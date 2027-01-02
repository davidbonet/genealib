# Python API

Import the public functions from `genealib`. Pass a GEDCOM path as a string or `pathlib.Path`. For [several files](user_guide/matching.md), pass an ordered list or tuple of paths. Relative paths resolve from the working directory. Use keyword arguments for settings.

| Task | Read or preview | Write |
| --- | --- | --- |
| Check an import | [validate](#validate) | |
| Explore people | [tree_data](#tree-data) | [export_tree](#export-tree), [view](#view) |
| Create a graphic | [Graphic layouts](options.md#graphics) | [export_graphic](#export-graphic) |
| Explore places | [map_data](#map-data), [map_coordinate_prompt](#map-coordinate-prompt) | [export_map](#export-map) |

The signatures below come from the installed package. See [report fields](reports.md) for the returned dictionaries. Examples use the [checkout](installation.md) as the working directory.

## Argument types

| Arguments | What to pass |
| --- | --- |
| `source`, `output`, `media` | Use paths. Only `source` can take a sequence. `media` names a directory. The suffix of `output` selects the format. |
| `focus`, `compare`, `compare_ancestors`, `compare_descendants`, `through`, `expand`, `partners`, `exclude_in_laws`, `scope`, `generations` | [Selection options](options.md#selection). Person selectors are strings. Pass a pair for `compare`. Use `compare_ancestors=True` to extend the shared lines back as far as the tree goes. In the same order, set `compare_descendants` to two values chosen from `"none"`, `"children"` and `"all"`. Use an ordered sequence for multiple expansions. Leave `partners=None` for the scope default. |
| `encoding` | [Confirm a legacy encoding](options.md#legacy-files) with a string such as `"ansel"` or `"windows-1252"`. For multiple inputs pass a list in file order. |
| `matches` | A [matching policy](options.md#multiple-files) or a list of pairs of file-qualified GEDCOM keys. |
| `find`, `search`, `search_scope`, `filtered`, `anonymize`, `selection_only` | [Tree query and privacy settings](options.md#tree-search-and-privacy). Text filters take strings. Use Python booleans for switches. |
| `collapse`, `highlight` | Fold one or more cards or trace one target with [tree functions](user_guide/trees.md#read-a-large-branch). |
| Layout, content and printing | [Tree export options](options.md#tree-appearance-and-export) include an integer width percentage, case-sensitive font name, boolean switches and [print modes](options.md#print-layouts). |
| `event`, `place`, `century`, `decade`, `reference`, `generation`, `person`, `bounds`, `coordinates` | [Map options](options.md#map-options) include signed generations, pairs of numeric coordinates and a JSON file or list of location dictionaries. |

## export_graphic

```{eval-rst}
.. autofunction:: genealib.export_graphic
```

Compare the two cousins, label one as **Me**, and edit the other card. Reopen the draft to generate a 350 dpi PNG.

```python
import genealib

source = "examples/demo.ged"
draft = genealib.export_graphic(
    source, "local/cousins.json", compare=("Leo Bellmere", "Ruth Mercer"),
    partners=True, me="Leo Bellmere", mask=1, title="Our two branches",
    cards=[{"person": "Ruth Mercer", "name": "Ruth"}],
)
genealib.export_graphic(source, "local/branches.png", config=draft)
```

Use an exact thumbnail title for a document. The graphic includes the selected image, caption and reference.

```python
import genealib

genealib.export_graphic(
    "examples/royals/spain.ged", "local/charter.svg", layout="records",
    title="King John of England",
    records=[{"heading": "Runnymede · 1215", "name": "Magna Carta",
              "images": ["Magna Carta, 1215"],
              "citation": "British Library · Cotton MS Augustus II 106"}],
)
```

Check the [graphic options](options.md#graphics) and the [draft privacy guide](user_guide/sharing.md#save-and-reopen-a-draft) before sharing.

## validate

```{eval-rst}
.. autofunction:: genealib.validate
```

```python
from pathlib import Path
import genealib

counts = genealib.validate(Path("examples/demo.ged"))
assert counts == {"people": 8, "families": 3}
```

Validation runs separately from queries. When importing multiple files, check individual counts as well as the combined result. This function takes no manual match decisions. To see their effect, compare two full `tree_data` reports.

## tree_data

```{eval-rst}
.. autofunction:: genealib.tree_data
```

A plain call returns the whole tree. Use `find` for a name lookup and `search` for a keyword. Use `focus` or a two-item `compare` to choose people and calculate relationships. Pass `scope` only with a compatible selection. A search can return zero results without raising an exception.

```python
import genealib

source = "examples/demo.ged"
report = genealib.tree_data(source, compare=("Leo Bellmere", "Ruth Mercer"))
print(report["comparison"]["description"])
names = {p["id"]: p["name"] for p in report["people"]}
for ancestor in report["comparison"]["ancestors"]:
    print(names.get(ancestor, ancestor))
```

A shared ancestor may be outside a narrower diagram. Resolve remaining IDs against the whole import with the same language, privacy and matching settings. See [choosing a branch](user_guide/relationships.md).

## export_tree

```{eval-rst}
.. autofunction:: genealib.export_tree
```

Reuse the same selection dictionary for inspection and export. Leave `find` out of the export call. It is a report filter. `search` can preset a regular HTML page. Choose diagram settings and the output format separately.

```python
import genealib

source = "examples/demo.ged"
selection = dict(focus="Arthur Bellmere", scope="descendants", generations="all")
people = genealib.tree_data(source, **selection)["people"]
if people:
    path = genealib.export_tree(source, "local/descendants.html", **selection,
                                layout="pedigree", diagonal=True, align_tips=True,
                                width=85, selection_only=True)
    print(path, len(people))
```

With `media`, [linked records](user_guide/trees.md#documents-on-family-branches) appear as thumbnails by default in a detailed diagram (`record_links="thumbnails"`). Pass `record_links="icons"` for small icons or `record_links="off"` to hide them. Use `layout="fan"` with `focus` for a 360-degree four-color [fan chart](user_guide/trees.md#fan) of one person’s ancestors (`scope="ancestors"`, `partners=False` and `generations="all"` by default). See [tree exports](user_guide/trees.md) for print modes, image roots, compatible settings and output formats. See [sharing](user_guide/sharing.md) before sending HTML.

## view

```{eval-rst}
.. autofunction:: genealib.view
```

```python
import genealib

page = genealib.view("examples/demo.ged", "local/leo.html",
                     open_browser=False, focus="Leo Bellmere",
                     scope="direct", view="basic", selection_only=True)
assert page.is_file()
```

The keyword `view` chooses how much detail appears on a card. The function `view()` controls saving and opening the page. Its `**options` are the HTML-compatible `export_tree` settings. Use `export_tree` directly for PDF and SVG.

## map_data

```{eval-rst}
.. autofunction:: genealib.map_data
```

```python
import genealib

report = genealib.map_data("examples/royals/spain.ged", event="BIRT", century=18)
print(len(report["events"]), len(report["pins"]))
print([(p["label"], p["count"]) for p in report["pins"][:3]])
```

`**filters` accepts the selection, temporal, spatial, language, matching and detail arguments in `export_map` below, plus `exclude`. Omit `output` and `title`. The detail setting affects the artwork. To check coverage compare the total pin count with the event count. Several events can share one pin.

## export_map

```{eval-rst}
.. autofunction:: genealib.export_map
```

```python
import genealib

source = "examples/royals/spain.ged"
filters = dict(century=18, bounds=((35, -10), (44, 5)), language="es")
report = genealib.map_data(source, **filters)
if report["pins"]:
    output = genealib.export_map(source, "local/peninsula.pdf", **filters,
                                 title="Monarquía española")
    assert output.read_bytes()[:5] == b"%PDF-"
```

See [maps](user_guide/maps.md) for coordinate formats, overlays and filters. The [notebook](tutorials/births.ipynb) chooses a decade from the actual distribution.

## map_coordinate_prompt

```{eval-rst}
.. autofunction:: genealib.map_coordinate_prompt
```

```python
import genealib

instructions = genealib.map_coordinate_prompt(language="ca")
assert isinstance(instructions, str) and instructions.strip()
print(instructions)
```

For a data-only workflow, write `map_data(source)["missing"]` to a JSON file and use the returned text as instructions for reviewing that file. Keep unverified coordinates blank.

## Handling failures

Use a fresh output path per job. File operations can replace an existing destination. Resolve the input path first if the process changes directories. Surface the original exception to the operator, especially for ambiguous names. A failed query and a successful query with zero matches require different decisions.

```python
import genealib

try:
    result = genealib.tree_data("examples/demo.ged", find="Bellmere")
except (ValueError, OSError, RuntimeError) as error:
    raise SystemExit(f"Could not read the tree: {error}") from error
if not result["people"]:
    raise SystemExit("No names matched.")
print(len(result["people"]))
```

For common messages and fixes, see [troubleshooting](troubleshooting.md).
