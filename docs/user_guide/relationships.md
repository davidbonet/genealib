# Branches, comparisons and lineages

Start from one person for a branch, or two for a comparison. With neither selector you get the full import. These selections work with tree and map commands. The examples use tree reports so you can inspect the people and links behind each diagram.

## Choose a branch

Open the [Spanish monarchy](https://genealib.com/en/?demo=spain), select **Felipe VI of Spain** and choose **Ancestors**. Set **Generations** to **2** and switch to **Detailed** for portraits. Of the 745 people in the tree, you’ll see only Felipe, his parents and his four grandparents.

![Felipe VI below his parents and grandparents](../screenshots/felipe-ancestors.webp)

```sh
genealib tree examples/royals/spain.ged --focus "Felipe VI of Spain" \
  --scope ancestors --generations 2 --no-partners -o local/felipe.html
```

| Goal | Use with `focus` |
| --- | --- |
| Include connected households and in-laws | `branch`, the default for a focus |
| Follow ancestry and descent, limiting in-law branches | `blood-branch` |
| Keep the direct line and its immediate context | `direct` |
| Widen the direct line one step at a time | `direct-1` through `direct-5` |
| Look in one direction only | `ancestors` or `descendants` |
| Follow a recorded genetic line | `chrY`, `chrMT` or `chrY-chrMT` |

`direct` can include siblings and co-parents. For just earlier generations, choose `ancestors`. Compare the growing sets in the fictional family.

```python
import genealib

last = set()
for scope in ("direct", "direct-1", "direct-2"):
    report = genealib.tree_data("examples/demo.ged", focus="Leo Bellmere",
                                scope=scope, partners=False)
    names = {p["name"] for p in report["people"]}
    print(scope, len(names), sorted(names - last))
    last = names
```

The first selection has five people. The next adds Nora, Leo's aunt. The third adds Ruth, his cousin. The number after `direct-` measures extra layers of relatives. The separate `generations` control sets a depth in one direction.

**Exclude in-laws** filters the current branch or direct line. For example, choose **Direct line + 2** and check **Exclude in-laws**. The tree keeps the same reference person and degree. Uncheck it to bring back the other branches. Use `exclude_in_laws=True` in Python or `--exclude-in-laws` on the command line. On a whole branch this gives the same selection as `blood-branch`.

```sh
genealib tree examples/kennedy/kennedy.ged --focus "John F. Kennedy" \
  --scope direct-2 --exclude-in-laws --no-partners -o local/jfk-relatives.html
```

**Show partners** adds partners to the filtered selection. A partner who is also a relative stays visible through that relationship even when this option is off. Directional and chromosome selections start with this off. Other scopes default to on. With **Exclude in-laws** off, showing partners can reveal the partner's branch if the selected person's only connection is that partner. The selected person remains the reference. Switching partners off still keeps people needed for the chosen relationships.

**Recent only** keeps people without recorded deaths and ancestors that connect them. It works on the whole tree and with `branch`, `blood-branch` or `direct`. Missing death information can be incomplete. For sharing, use the [privacy controls](sharing.md).

## Grow one branch at a time

The reference person is at depth zero. Directional views start at three generations by default. Choose a positive integer or `all`. A recorded grandparent link can span two generations. Inspect `expandable` before asking to open a branch.

```python
import genealib

source = "examples/demo.ged"
start = dict(focus="Arthur Bellmere", scope="descendants", generations=1)
first = genealib.tree_data(source, **start)
names = {p["id"]: p["name"] for p in first["people"]}
print([names[key] for key in first["expandable"]])
next_step = genealib.tree_data(source, **start, expand=["Martin Bellmere"])
assert len(first["people"]) == 3
assert len(next_step["people"]) == 4
```

```sh
genealib tree examples/demo.ged --focus "Arthur Bellmere" --scope descendants \
  --generations 1 --expand "Martin Bellmere" --expand "Nora Bellmere" \
  --data local/expanded.json
```

Expansions are applied in order. For a deeper branch, expand its visible parent first. Repeat the earlier expansions in each new call. Use `generations="all"` to follow every available line in the chosen direction.

## Compare two people

The first person is the reference. Read the answer as “Who is the second person to the first?” Swap the names to reverse that question. A person may be both a partner and a relative. Check every item in their `relationships` array.

```sh
genealib tree examples/royals/spain.ged \
  --compare "Ferdinand VII of Spain" "Maria Luisa of Spain" \
  --all-relationships --selection-only -o local/two-relationships.html
```

Look for the aunt and cousin relationships. `all-relationships` changes what fits on each card. It does not create additional links.

- `all-paths` is the default. It follows the connections to shared ancestors. Each pair of lines stops at its meeting point. An earlier ancestor can appear if another route reaches them independently.
- `nearest` narrows the comparison to the closest connections.
- `shared-direct` follows the shared line. Add `-1` through `-5` for wider layers of relatives.
- `through` selects a particular meeting point. Omit `scope` for this call. Read `comparison.ancestors` on the initial comparison and resolve the IDs against the full import.

### Show earlier generations

In **Compare two people**, turn on **Show earlier generations** under **Scope**. Genealib follows the parents of each shared ancestor on the selected paths, then their parents, and so on. The checkbox is available when there are earlier generations to add. The relationship, meeting points and path counts stay the same.

For example, John F. Kennedy and Robert F. Kennedy share two parents. Compare the brothers with **Show partners** off. The initial view shows four people. **Show earlier generations** adds the Kennedy and Fitzgerald lines above their parents. You can also [show children](#show-children-below-either-person) on either side.

```sh
genealib tree examples/kennedy/kennedy.ged \
  --compare "John F. Kennedy" "Robert F. Kennedy" --compare-ancestors \
  --no-partners -o local/earlier-generations.html
```

To follow just one line, choose the shared ancestor under **Scope**. In Python, use `through` with `compare_ancestors=True`.

```python
import genealib

result = genealib.tree_data("examples/kennedy/kennedy.ged",
                            compare=("John F. Kennedy", "Robert F. Kennedy"),
                            through="Rose Fitzgerald Kennedy", compare_ancestors=True, partners=False)
names = {person["name"] for person in result["people"]}
assert "John Francis Fitzgerald" in names and "P. J. Kennedy" not in names
```

### Show children below either person

Under each name in **Compare two people**, choose **Children only** for one generation or **All descendants** for every recorded generation. **No extra descendants** restores the original selection on that side. People already on a connecting path stay visible. The relationship and route counts still describe the two people you chose.

In the fictional tree, compare Martin and Nora Bellmere. Adding children on both sides shows Leo and Ruth below their parents. They share grandparents. Turn off **Show partners** to keep just the two lines.

```sh
genealib tree examples/demo.ged --compare "Martin Bellmere" "Nora Bellmere" \
  --compare-descendants children children --no-partners -o local/siblings.html
```

You can also expand only one side. This example follows all of Martin’s descendants and leaves Nora’s side unchanged.

```python
import genealib

pair = ("Martin Bellmere", "Nora Bellmere")
result = genealib.tree_data("examples/demo.ged", compare=pair,
                            compare_descendants=("all", "none"), partners=False)
names = {person["name"] for person in result["people"]}
assert "Leo Bellmere" in names and "Ruth Mercer" not in names
```

With earlier generations or descendants added, **Create graphic** opens on **Current tree** so the preview and export include them.

### Count independent routes

On [Genealib](https://genealib.com/en/), combine the British and Spanish monarchies and choose **Five paths from Queen Victoria**. Switch to **Detailed** and turn off **Compact layout** to see all 22 people on separate branches. Follow the three lines down to Felipe VI and the two down to Charles III.

![Queen Victoria at the top of the five lines of descent to Felipe VI and Charles III](../screenshots/victoria-paths.webp)

The Spanish and British royal files share identifiers. Import them together to count the paths to Victoria.

```python
import genealib

files = ["examples/royals/britain.ged", "examples/royals/spain.ged"]
pair = ("Felipe VI of Spain", "Charles III")
result = genealib.tree_data(files, compare=pair, through="Queen Victoria",
                            partners=False)
comparison = result["comparison"]
assert comparison["pathCounts"] == [3, 2]
print(comparison["description"])
```

```sh
genealib tree examples/royals/britain.ged examples/royals/spain.ged \
  --compare "Felipe VI of Spain" "Charles III" --through "Queen Victoria" \
  --no-partners --no-compact --diagonal --white-background \
  --selection-only -o local/victoria.html
```

Felipe has three routes to Victoria and Charles has two in these files. Several routes can carry the same relationship term. The two counts refer to the selected ancestor. Use the route counts directly and keep them separate from kinship estimates.

## Trace Y and mitochondrial lines

Bobby Shriver's recorded lineage makes a useful two-arm example. Turn off compact layout to see each arm clearly.

```sh
genealib tree examples/kennedy/kennedy.ged --focus "Bobby Shriver" \
  --scope chrY-chrMT --view basic --no-compact --diagonal \
  --selection-only -o local/lineages.html
```

![Two arms of Bobby Shriver's ancestry](../screenshots/shriver-lineages.webp)

```python
import genealib

family = genealib.tree_data("examples/kennedy/kennedy.ged",
                            focus="Bobby Shriver", scope="chrY-chrMT")
names = {p["id"]: p["name"] for p in family["people"]}
for side in ("paternal", "maternal"):
    ids = family["lineage"][side]
    print(side, len(ids), [names[key] for key in ids])
```

There are seven steps on the paternal side and five on the maternal side. The arrays start with the nearest recorded parent. Missing or ambiguous parent roles can end a line.

These views follow recorded genetic roles. Adoption and other social links can appear elsewhere in the tree. For records with explicit `_GENEALIB_PARENT` roles, document every known genetic contribution for that child. Unspecified parents retain family connections without an inferred genetic link.

By default Y tracing requires `SEX M` at each step. A person-level `_GENEALIB_CHRY Y` permits tracing and `_GENEALIB_CHRY N` blocks it, including for descendants tracing through that person. A block wins on conflicting merged records. The flag leaves display names and kinship labels unchanged. When Y tracing is unavailable at the reference, `chrY` fails and the combined selection can fall back to `chrMT`. Check the effective `scope`. Neither privacy edition supports chromosome selections.

For recorded facts and relationship fields see [report fields](../reports.md). For all accepted options see [selection](../options.md#selection).
