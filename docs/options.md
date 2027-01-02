# CLI flags and Python keywords

Use this page to translate a viewer setting, command or Python call. The first column uses flags exactly as typed. Python arguments are keyword-only after the input and output paths. Defaults describe a fresh invocation.

## Inputs and outputs

| CLI | Python | Applies to and default |
| --- | --- | --- |
| `FILE [FILE ...]` | `source` | A path or an ordered sequence of paths. Required except for a map prompt. |
| `--encoding` | `encoding` | All GEDCOM inputs. Omit for `auto` (Python `None`). Choose `ansel`, `windows-1252` or `utf-8` to confirm an encoding. For multiple files repeat the flag or pass a list in input order, using `auto` for the other files. |
| `-o`, `--output` | `output` | Required by `export_tree`, `export_graphic` and `export_map`. Optional for `view`. CLI `tree` and `map` can write reports instead. |
| `--data` | `tree_data` or `map_data` | Tree or map JSON destination. Python returns the report directly. |
| `--no-open` | `open_browser=False` | `view` only. Opening defaults to true. |
| `-h`, `--help` | `help(genealib.tree_data)` | Get usage or a function’s docstring. |

### Legacy files

Genealib opens UTF-8 automatically. UTF-16 requires a byte order mark. Some Windows exports declare `1 CHAR ANSEL` even though they use Windows-1252. The same bytes can spell different names. When a file with this label has non-ASCII text and no Unicode byte order mark, confirm the encoding before validation, matching or export. If unsure, check the spellings in the viewer or request a UTF-8 export.

For example, use `genealib tree new.ged old.ged --encoding auto --encoding windows-1252` or `genealib.tree_data(["new.ged", "old.ged"], encoding=["auto", "windows-1252"])` when the second file is a confirmed Windows-1252 export. The `ansel` choice requires an ANSEL header. Encoding choices apply to the source files only.

## Selection

Use these with `tree`, `view`, `graphic` and `map` and the corresponding Python functions. Validation and coordinate prompts have no people selectors. A name must resolve to one person. Reuse a report ID only with the same inputs and import settings.

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--language` | `language` | `en` by default. Also `es` (Spanish), `ca` (Catalan), `ru` (Russian) and `el` (Greek). Affects labels, translated records and searches. Also accepted for prompts. |
| `--focus PERSON` | `focus` | One branch. Default scope becomes `branch`. |
| `--compare FIRST SECOND` | `compare=(first, second)` | Second relative to first. Default becomes `all-paths`. Mutually exclusive with focus. |
| `--compare-ancestors` | `compare_ancestors=True` | Off by default. Follow every earlier generation above each shared ancestor on the selected paths. With `through`, follow only that ancestor. |
| `--compare-descendants FIRST SECOND` | `compare_descendants=(first, second)` | For each person in `compare` order, add `none` (default), `children` or `all` descendants. The comparison and path counts stay the same. |
| `--scope` | `scope` | Explicit selection from the table below. |
| `--through PERSON` | `through` | For a comparison, trace both paths to a specific shared ancestor. Omit scope. |
| `--generations N` | `generations` | Positive integer or `"all"`. Only for ancestors or descendants. Defaults to 3, or `"all"` in `fan` layout. |
| `--expand PERSON` | `expand` | Expand one visible person in the chosen direction. Repeat in order or pass a string, list or tuple. Default empty. |
| `--partners`, `--no-partners` | `partners=True` or `False` | `None` lets the scope decide. Off for directional and chromosome views, on otherwise. |
| `--exclude-in-laws` | `exclude_in_laws=True` | Off. Hide branches connected only through partners. Keeps the selected `branch`, `direct` or `direct-1` through `direct-5` scope. Use `--no-partners` to omit the partners too. |
| `--recent` | `recent=True` | Off. Limit a full tree, `branch`, `blood-branch` or `direct` to people without recorded deaths and connecting ancestors. |
| `--hide-addresses` | `hide_addresses=True` | Off. Omit event addresses (`ADDR`) and their citations from searches, reports and exports, including embedded HTML data. Place names (`PLAC`) and coordinates remain. |

In the viewer, **Hide addresses** in **Tree options** and **Map options and export** controls the same setting. It also masks some street references in free text. Check notes, place names, map pins and media before sharing. Open the original GEDCOM to restore addresses omitted from an HTML export.

### Accepted scopes

| Selector | Values | Meaning |
| --- | --- | --- |
| Neither | `full` | Entire edition. |
| Focus | `branch`, `blood-branch` | Branch with related households, or a branch following ancestry and descent without the extra in-law branches. |
| Focus | `direct`, `direct-1`, `direct-2`, `direct-3`, `direct-4`, `direct-5` | Direct line and progressively wider layers of relatives. |
| Focus | `ancestors`, `descendants` | One direction with depth and optional expansions. |
| Focus | `chrY`, `chrMT`, `chrY-chrMT` | Paternal, maternal or combined recorded lineage. Spelling and case matter. |
| Compare | `all-paths`, `nearest` | All connecting paths to shared ancestors or a shorter nearest connection. |
| Compare | `shared-direct`, `shared-direct-1`, `shared-direct-2`, `shared-direct-3`, `shared-direct-4`, `shared-direct-5` | Shared line and progressively wider layers. |

[See the differences on real branches](user_guide/relationships.md). To include an individual’s recorded partners in a directional view, set the partner switch explicitly. People required by a path can remain even with partners off.

### Multiple files

Choose at most one matching policy. The same choices work for tree and map imports. See [matching across files](user_guide/matching.md).

| CLI | Python | Behavior |
| --- | --- | --- |
| `--match-none` | `matches="none"` or `()` | Default. Preserve automatic matches on shared identifiers. |
| `--match LEFT RIGHT` | `matches=[("1:I1", "2:I8")]` | Accept reviewed pairs. Repeat the flag for each additional pair. |
| `--match-all` | `matches="all"` | Select compatible suggestions. Tied alternatives can remain unresolved. |

## Tree search and privacy

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--find TEXT` | `find` | Partial names and aliases in `tree` reports only. Empty by default. |
| `--search TEXT` | `search` | Keyword in records or kinship terms. Empty by default. Also initializes regular tree HTML. Map search is different. |
| `--search-scope` | `search_scope` | `all` across the privacy edition, or `visible` for the diagram. Applies to keyword search. |
| `--filtered` | `filtered=True` | Off. Keep eligible deceased names and links only. |
| `--anonymize` | `anonymize=True` | Off. Use numbered placeholders for people without confirmed deaths and retain eligible family structure. |
| `--selection-only` | `selection_only=True` | Off. Embed only the diagram selection in tree HTML and discard the initial keyword query. |

Choose one privacy mode at most. Both exclude manual matches, `--match-all`, recent filtering, chromosome views, media, all content modes except `tree`, the biography appendix and printed years. See [what each export contains](user_guide/sharing.md).

### Fold or trace a branch

These two options apply to `tree`, `tree_data`, `export_tree` and `view`. Resolve people in the current selection, including any generation limits and expansions.

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--collapse PERSON` | `collapse=()` | Hide exclusive branches beyond these people. Repeat or pass a name, ID or list. A reduced HTML file omits the hidden records. |
| `--highlight PERSON` | `highlight=None` | One visible shortest path from the focus or first person compared. The target must remain visible after folding. |

## Tree appearance and export

Use these with `tree -o`, `view`, `export_tree` and `view()`. They do not change the report. See [layout and print recipes](user_guide/trees.md).

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--layout` | `layout` | `standard`, `generations`, `pedigree`, `fan` or `wildwood`. Default `standard`. Generations keeps each row together. Fan requires a single `focus` person, defaults to `scope="ancestors"`, `partners=False` and `generations="all"`, and draws a 360-degree four-color ancestor chart. |
| `--generation-labels`, `--no-generation-labels` | `generation_labels` | True. Show row labels in Generations. |
| `--auto-detail` | `auto_detail` | False. Reduce detail when zooming out in interactive HTML. Static Python and CLI exports use the requested card view. |
| `--minimap`, `--no-minimap` | `minimap` | True. Show a draggable overview when the tree overflows the HTML viewport. |
| `--card-width` | `card_width` | Preferred width in pixels, 120–480. Default 0 sizes each card automatically. |
| `--horizontal-gap`, `--vertical-gap` | `horizontal_gap`, `vertical_gap` | Extra pixels between cards and rows, each 0–160. Default 0. |
| `--text-size` | `text_size` | Card text in percent, 80–160. Default 100. |
| `--max-photos` | `max_photos` | Portraits per card, 0–3. Default 3. Coats of arms use a separate switch. |
| `--view` | `view` | `basic`, `dates-places` or `detailed`. Default `detailed`. |
| `--width` | `width` | Integer percent from 60 to 500 in steps of 5. Default 100. |
| `--font` | `font` | `default`, `Arial`, `Georgia`, `"Times New Roman"` or `Verdana`. |
| `--compact`, `--no-compact` | `compact` | True. Wrap and pack branches in Standard. |
| `--kinship-colors`, `--no-kinship-colors` | `kinship_colors` | True. Color cards by kinship (or grandparent branches in Fan) when available. |
| `--rounded` | `rounded` | False. Curve connections. |
| `--diagonal` | `diagonal` | False. Allow sloping branches. |
| `--junction-dots` | `junction_dots` | False. Mark line junctions. |
| `--align-tips` | `align_tips` | False. Align the tips of Pedigree branches. |
| `--oldest-at-bottom` | `oldest_at_bottom` | False. Reverse the direction of generations. |
| `--mirror` | `mirror` | False. Reverse left and right. |
| `--white-background` | `white_background` | False. Remove the dotted background. |
| `--all-relationships` | `all_relationships` | False. Show every relationship on cards. |
| `--media DIR` | `media` | No external media directory by default. Resolve referenced files under this root. |
| `--content` | `content` | Defaults to `shown` for ordinary exports, preserving the view and visible card images. `tree` omits images from the diagram and is the default for privacy editions, pedigree diagrams, fan charts and grouped sheets. `portraits` uses detailed cards with ordinary images. `profiles` includes both image types and biographies. |
| `--portraits`, `--no-portraits` | `portraits` | Default `None` shows ordinary card images in Detailed only. Override in any card view. |
| `--arms`, `--no-arms` | `arms` | `True` by default. Show [tagged coats of arms](user_guide/trees.md#coats-of-arms) on person and partner cards. |
| `--record-links` | `record_links` | `thumbnails` by default. Show [documents on family branches](user_guide/trees.md#documents-on-family-branches) and death events in Detailed view and As shown exports. Use `icons` for small icons or `off` to hide them. |
| `--appendix` | `appendix` | False. Append biographies to a detailed diagram with `shown` or `tree` outside Pedigree, Fan and print mode. |
| `--appendix-images`, `--no-appendix-images` | `appendix_images` | True. Include illustrations and document captions in the appendix. Use `False` for text only. Independent of portraits and shields on the diagram. |

### Print layouts

Only `tree` and `export_tree` offer print layouts. Set a PDF destination.

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--print-mode` | `print_mode` | None for a regular export. Choose `diagram`, `groups`, `families`, `branches` (linked trees with an index) or `book`. |
| `--paper` | `paper` | `a4` or `a3`. Defaults to `a4`. |
| `--years` | `years=True` | Off. Include birth and death years in `groups`. |

## Graphics

Use `genealib graphic` or `export_graphic` with local Chrome or Chromium. Choose a destination ending in `.png` (350 dpi), `.svg`, `.pdf` or `.json` (a private, editable draft). The [examples](cli.md#graphic) use public trees.

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--layout` | `layout` | `tree` follows the viewer selection. With a pair, the default is `generations`. Passing `--compare-ancestors` or `--compare-descendants` selects the `tree` layout. Use `paths` for all connections, `branches` to simplify one ancestral family, or `records` to show documentary evidence. Passing rows selects `records` by default. |
| `--config DRAFT.json` | `config` | Reopen a draft with its original language, IDs and settings. Python also accepts a dictionary. Use the same input order, matching, privacy edition and media. Only the four text fields below can override the saved graphic. |
| `--title`, `--subtitle`, `--summary`, `--note` | `title`, `subtitle`, `summary`, `note` | Replace the suggested title, subtitle, callout and source note. Up to 160 characters for the title and 360 for each other field. |
| `--compare`, `--through` | `compare`, `through` | A pair is required for generations, paths and branches. Optionally restrict paths to a shared ancestor. Use a single focus or a pair for automatic record selection. |
| `--route N` | `route` | One-based editor choice. Generations starts at the first path. Paths starts with all families (1), followed by individual families. Branches starts with the family with the most routes. |
| `--partners`, `--no-partners` | `partners` | On for generations, off for paths and branches. Tree uses the selection default. |
| `--third PERSON` | `third` | Optional third descendant of the same ancestors in generations. |
| `--me PERSON`, `--mask N` | `me`, `mask` | Use together to replace names and hide images through yourself (0), your parents (1), grandparents (2) or great-grandparents (3). Off by default. Check your own text and scans separately. |
| `--include-me` | `include_me` | Add yourself below your parent in generations. Requires a mask and a parent at the end of a path. Off by default. |
| `--width N` | `width` | Branch spacing in tree, paths or branches, 60 to 500 in steps of 5. Default 100. |
| `--media DIR`, `--photos`, `--no-photos` | `media`, `photos` | Use local linked images from this folder or the built-in images for unchanged examples. Photos default on in the full edition. Disabling them also disables automatic scan selection. |
| `--cards FILE.json` | `cards` | Array of edits with a unique `person` and optional `name`, `caption` and `image`. Python also accepts the array directly. |
| `--records FILE.json` | `records` | Array of rows with optional `heading`, `name`, `description`, `citation` and `images` (up to two). Python also accepts the array directly. Without rows the editor tries one linked scan per person. |

Use an exact image title or one-based position in the relevant thumbnail menu. Zero means no image. A card uses its own media list. A document row uses the tree's image list. External URLs are never fetched. In the tree layout, selection options such as `scope`, `generations`, `expand` and `recent` work as in [tree selection](#selection).

## Map options

The [selection](#selection) and [matching](#multiple-files) arguments also apply to maps. Most map filters accept one value. Combine filters to narrow the result.

| CLI | Python | Meaning and default |
| --- | --- | --- |
| `--event TAG` | `event` | GEDCOM tag, such as `BIRT` or `MARR`. All tags by default. |
| `--century` | `century` | Integer 1 to 100 or `"unknown"`. No period filter by default. |
| `--decade` | `decade` | Integer 100 to 9990 divisible by ten. Mutually exclusive with century. |
| `--search TEXT` | `search` | Match a name, place or event type. Empty by default. |
| `--place LABEL` | `place` | Exact displayed place or `"?"` for unlocated events. All places by default. |
| `--person PERSON` | `person` | Name or ID. Repeat for a group or pass a string, list or tuple. Intersects the tree selection. |
| `--reference PERSON` | `reference` | Set the origin for signed generations. Omitted by default. |
| `--generation N` | `generation` | Requires reference. Negative for ancestors, positive for descendants, 0 for self, `"other"` for unassigned. |
| `--bounds S W N E` | `bounds=((s, w), (n, e))` | Inclusive latitude/longitude corners. Python accepts copied bounds text too. Fit pins automatically by default. |
| `--coordinates FILE.json` | `coordinates` | Load reviewed places for this run. Python also accepts a list of rows. |
| `--exclude-place LABEL` | `exclude` | Omit exact original place labels from `missing` only. Repeat or pass a list to `map_data`. |
| `--export-missing FILE.json` | `report["missing"]` | Write a location template. In Python read this list from `map_data`. |
| `--title TEXT` | `title` | Nonempty printable export title. Defaults to localized “Family events”. |
| `--detailed`, `--no-detailed` | `detailed` | True. Show rivers, regional boundaries and localized towns on the map. |
| `--prompt json` or `--prompt gedcom` | `map_coordinate_prompt(gedcom=False)` or `gedcom=True` | Return instructions for a JSON template or a GEDCOM. |

[Map recipes](user_guide/maps.md) show bounds, coordinate review and the difference between `generation` and `generations`.
