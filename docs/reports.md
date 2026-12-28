# Report fields

`tree_data` and `map_data` return dictionaries containing JSON values. The CLI writes the equivalent structure with `--data`. Use a report to answer a question or check an export. Keep the original GEDCOM for editing and exchange. These reports omit parts of the source and use generated identifiers.

A `graphic` JSON output is an [editable draft](user_guide/sharing.md#save-and-reopen-a-draft). It stores the editor settings for one graphic. Use `tree_data` or `map_data` for record queries.

## Tree report

```python
import genealib

tree = genealib.tree_data("examples/demo.ged")
print(sorted(tree))
assert len(tree["people"]) == 8
assert len(tree["families"]) == 3
by_id = {p["id"]: p for p in tree["people"]}
for a, b, steps in tree["edges"]:
    print(by_id[a]["name"], steps, by_id[b]["name"])
```

| Field | Shape and meaning |
| --- | --- |
| `scope` | Effective scope string. Includes `full` for a plain query and `via-person-N` for a specific ancestor. Check this value if a combined lineage falls back to one arm. |
| `people` | Array of person rows after the selection and search rules. An empty array is a valid search result. |
| `families` | Families touching at least one result. `partners`, `children` and the optional `challenged` list contain only IDs present in `people`. A partial family can have only one member. |
| `edges` | Arrays of `[a, b, steps]`. Zero connects partners. Positive steps lead from an older to a younger relative, usually 1 for parent to child or 2 for a recorded grandparent link. |
| `events` | [Event rows](#event-rows) involving a result. Includes records without places, such as names. |
| `conflicts` | Arrays of `[parentId, childId]` with contradictory parentage evidence, restricted to returned IDs. Review the original records. |
| `suggestions` | Array of [possible matches](#possible-matches). Often empty. |
| `matched` | When present, counts of consolidated `people` and `families` across input files. These cover the import before searching. |

### People and families

In private reports, a family’s optional `challenged` array lists the child IDs marked `STAT CHALLENGED` for that family. The diagram can include these people. Their tentative links stay out of `children`, `edges` and kinship calculations.

- Both have a string `id`, for example `person-6` or `family-0`. Use these as join keys within an import. File order, matching and privacy settings can change their meaning. File-local GEDCOM pointers and [match keys](user_guide/matching.md) are different identifiers.
- `facts` contains formatted strings. Use event tags and dates for analysis. `notes` contains objects with `text`, `refs` and optionally `media`. Each media entry has `title`, `refs` and an optional `caption`. Tagged coats of arms also have `role` set to `"arms"`. The record can also have its own `media` array. References are strings. The report holds descriptions without image bytes.
- A person has `name` and `relationships`. Each relationship has `term` and may have `description`. Labels use the selected language and describe that person relative to the reference person. The array can be empty or contain several entries.
- `in_view` is a boolean on keyword matches. For a normal selection or name lookup it is absent. `false` means the person matched outside the diagram. See [search scope](user_guide/search.md).

### Fields added by specific selections

| When | Additional fields |
| --- | --- |
| `highlight` | `highlight_path` lists person IDs from the reference to the target on one shortest visible path. Synthetic sibling hubs are omitted. Folding with `collapse` changes the visible selection before search. |
| `scope="ancestors"` or `"descendants"` | `generations` is the requested depth or `"all"`. `max_generations` is the available depth. `expandable` lists visible IDs with further branches. |
| `compare=(a, b)` | `comparison.description` describes B relative to A. `comparison.ancestors` lists shared ancestor IDs, potentially including ones outside the returned diagram. |
| `compare` with `through` | `comparison.pathCounts` gives the number of routes from A and B respectively to that ancestor. |
| Chromosome scope | `lineage.anchor` is the reference ID. `lineage.scope` and `lineage.combined` identify the effective view. `paternal` and `maternal` are arrays of IDs, nearest first, excluding the anchor. An unused arm is empty. |

For example, the combined lineage for Leo Bellmere in the bundled demo gives this `lineage` object.

```json
{
  "anchor": "person-6",
  "scope": "chrY-chrMT",
  "combined": true,
  "paternal": ["person-2", "person-0"],
  "maternal": ["person-3"]
}
```

Use `report.get("comparison", {})` when handling several kinds of report. Access the actual fields directly if your job requires a comparison. That way a mistaken selection fails early.

## Map report

```python
import genealib

result = genealib.map_data("examples/demo.ged")
assert len(result["events"]) == 18
assert len(result["pins"]) == 3
participants = {p["id"] for e in result["events"] for p in e["people"]}
located = sum(pin["count"] for pin in result["pins"])
print(len(participants), located, len(result["events"]) - located)
```

| Field | Shape and meaning |
| --- | --- |
| `events` | [Event rows](#event-rows) that have a place and pass all filters. A named place can lack coordinates. |
| `people` | Candidates after the diagram and person selection, before event filters. Each has `id`, `name` and `generation`, a signed integer or `null` when unassigned. Use `events[].people` to count participants in a period. |
| `pins` | Each has `label`, `coord` as `[latitude, longitude]` and `count`. Grouped by displayed name and point, sorted by descending count and then label. |
| `bounds` | Two corners `[[south, west], [north, east]]`. Uses supplied bounds or a fitted viewport. Without either bounds or pins this is `null`. |
| `decades` | Objects with `year` and `count`. Includes intervening decades with zero events. A bounded range contributes to each decade it overlaps. An undated event contributes to none. |
| `missing` | Unique original place names still needing coordinates, after filters and exclusions. See the [coordinate workflow](user_guide/maps.md). |
| `skipped` | Number of supplied location rows minus the number of distinct accepted places. Includes duplicate, conflicting, unknown and invalid rows. |
| `suggestions` | Same match object format as a tree report. Use a full tree report for import counts. |

The CLI's `--export-missing` writes just the `missing` array. This differs from saving the complete report with `--data`.

## Event rows

Both reports use this structure. The example is the first mapped birth in `examples/demo.ged`.

```json
{
  "people": [{"id": "person-0", "name": "Arthur Bellmere"}],
  "tag": "BIRT",
  "type": "Birth",
  "date": "24 OCT 1880",
  "place": "Alderwick Quay",
  "coordinates": [50.4, -3.57],
  "imported": false,
  "lines": ["✳ 24 OCT 1880, Alderwick Quay"],
  "sources": []
}
```

Use `tag` for language-independent filtering. `type` is the displayed event type. `date` and `place` are strings and can be empty. `coordinates` is a latitude/longitude pair or `null`. `imported` indicates a point supplied by a coordinate file or row list. `lines` and `sources` hold display strings and references. `people` includes the selected participants. A marriage involving two people can be a single event.

With `--hide-addresses` or `hide_addresses=True`, event `lines` and record `facts` omit `ADDR`. For events with an address, `sources` is empty because a citation can repeat the street. Genealib also masks some street references in free text. Check `place`, `coordinates`, notes and media before sharing.

The `date` field uses the selected display language. Genealib recognizes plain English dates in GEDCOM exports, including dates typed in Ancestry. In English, `May 14, 1839` appears as `14 MAY 1839` and `Abt. July 1843` as `≈ JUL 1843`. An exact birth date can support a match across files. An approximate date or an incomplete year such as `185.` supplies no birth date evidence.

## Possible matches

A suggestion has `pair` (two file-qualified record keys), `names` (two display names), `confidence` (`Possible`, `High` or `Very high`), `reasons` (an array of strings) and `conflict` (a boolean for conflicting birth details). These entries describe candidates for review across the import. The [two-file example](user_guide/matching.md) shows how to use a reviewed pair in a new query. A high label alone cannot establish identity.
