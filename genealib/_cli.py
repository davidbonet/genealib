"""Genealib command-line interface."""

import argparse
import json
from pathlib import Path
import sys
import webbrowser

from ._graphic import GRAPHICS, export_graphic
from ._map import export_map, map_coordinate_prompt, map_data
from ._runtime import BRANCHES, COMPARISONS, COMPARE_DESCENDANTS, LANGUAGES
from ._viewer import add_encoding_argument, write_page
from ._tree import (CONTENTS, FONTS, LAYOUTS, PRINT_MODES, RECORD_LINKS, SEARCH_SCOPES, VIEWS,
                    export_tree, tree_data, validate, view)


def _destinations(inputs, outputs):
    used = list(inputs)
    for path in outputs:
        if path is None:
            continue
        if any(path.resolve() == p.resolve() or path.exists() and p.exists() and path.samefile(p) for p in used):
            raise ValueError("Choose separate paths for inputs and outputs.")
        used.append(path)


def _json(path, payload):
    data = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    if path is None:
        sys.stdout.write(data)
        return
    write_page(path, data)
    print(f"Saved {path}.")


def _selection(args):
    return dict(encoding=args.encoding, language=args.language, matches=args.match_mode or args.match,
                focus=args.focus, compare=args.compare,
                compare_descendants=args.compare_descendants, compare_ancestors=args.compare_ancestors,
                through=args.through, partners=args.partners, recent=args.recent, scope=args.scope,
                exclude_in_laws=args.exclude_in_laws,
                generations=args.generations, expand=args.expand, hide_addresses=args.hide_addresses)


def _map(args):
    if args.prompt:
        print(map_coordinate_prompt(language=args.language, gedcom=args.prompt == "gedcom"))
        if not (args.output or args.data or args.export_missing):
            return
    if not args.files:
        raise ValueError("Provide at least one GEDCOM file.")
    if not (args.output or args.data or args.export_missing):
        raise ValueError("Choose -o, --data or --export-missing.")
    _destinations([*args.files, *([args.coordinates] if args.coordinates else [])],
                  [args.data, args.export_missing, args.output])
    options = dict(
        event=args.event, century=args.century, decade=args.decade, search=args.search, place=args.place,
        person=args.person, reference=args.reference, generation=args.generation, coordinates=args.coordinates,
        bounds=[args.bounds[:2], args.bounds[2:]] if args.bounds else None, **_selection(args)
    )
    if args.export_missing or args.data:
        data = map_data(args.files, exclude=args.exclude_place, **options)
        if args.export_missing:
            _json(args.export_missing, data["missing"])
        if args.data:
            _json(args.data, data)
        if data["skipped"]:
            print(f"Skipped {data['skipped']} coordinate rows.", file=sys.stderr)
    if args.output:
        path = export_map(args.files, args.output, title=args.title, detailed=args.detailed, **options)
        print(f"Saved {path}.")
        if path.suffix.lower() == ".html":
            print("This interactive page includes the entire tree. Review it before sharing.")


def _tree(args):
    _destinations(args.files, [args.output, args.data])
    if args.selection_only and args.command == "tree" and not args.output:
        raise ValueError("Choose an HTML output with --selection-only.")
    options = dict(filtered=args.filtered, anonymize=args.anonymize, search=args.search,
                   search_scope=args.search_scope, **_selection(args))
    options.update(collapse=args.collapse, highlight=args.highlight)
    if args.command == "tree" and (args.data or not args.output):
        _json(args.data, tree_data(args.files, find=args.find, **options))
        if not args.output:
            return
    options.update(layout=args.layout, view=args.view, width=args.width, font=args.font, selection_only=args.selection_only,
                   content=args.content, media=args.media, appendix=args.appendix, appendix_images=args.appendix_images,
                   portraits=args.portraits, arms=args.arms, record_links=args.record_links,
                   generation_labels=args.generation_labels,
                   auto_detail=args.auto_detail, minimap=args.minimap, card_width=args.card_width,
                   horizontal_gap=args.horizontal_gap, vertical_gap=args.vertical_gap,
                   text_size=args.text_size, max_photos=args.max_photos,
                   compact=args.compact, rounded=args.rounded, diagonal=args.diagonal,
                   junction_dots=args.junction_dots, align_tips=args.align_tips,
                   oldest_at_bottom=args.oldest_at_bottom, mirror=args.mirror,
                   white_background=args.white_background, kinship_colors=args.kinship_colors,
                   all_relationships=args.all_relationships)
    if args.command == "view":
        output = view(args.files, args.output, open_browser=False, **options)
    else:
        output = export_tree(args.files, args.output, print_mode=args.print_mode, paper=args.paper,
                             years=args.years, **options)
    print(f"Saved {output.resolve()}.")
    if output.suffix.lower() == ".html":
        if args.selection_only:
            print("Only the selected people are embedded. Check notes and photos before sharing.")
        else:
            print("This page embeds the whole tree in the selected privacy mode. Review it before sharing.")
    if args.command == "view" and not args.no_open and not webbrowser.open(output.resolve().as_uri()):
        print("Could not launch a browser. Open the saved HTML file locally.", file=sys.stderr)


def _selectors(command):
    group = command.add_argument_group("tree selection")
    group.add_argument("--language", choices=LANGUAGES, default="en")
    matching = group.add_mutually_exclusive_group()
    matching.add_argument("--match", nargs=2, action="append", default=[], metavar=("LEFT", "RIGHT"),
                          help="Join a reviewed pair across files, e.g. 1:I1 2:I8. Repeat for more pairs.")
    matching.add_argument("--match-all", dest="match_mode", action="store_const", const="all",
                          help="Accept compatible suggestions, leaving tied alternatives for review.")
    matching.add_argument("--match-none", dest="match_mode", action="store_const", const="none",
                          help="Keep only automatic identifier matches (default).")
    pair = group.add_mutually_exclusive_group()
    pair.add_argument("--focus", help="Select a branch by name or person ID.")
    pair.add_argument("--compare", nargs=2, metavar=("FIRST", "SECOND"), help="Compare two people.")
    group.add_argument("--compare-ancestors", action="store_true",
                       help="Follow earlier generations above the shared ancestors in this comparison.")
    group.add_argument("--compare-descendants", nargs=2, choices=COMPARE_DESCENDANTS, metavar=("FIRST", "SECOND"),
                       help="Add descendants for each compared person in order (none, children or all).")
    group.add_argument("--scope", choices=("full", *BRANCHES, *COMPARISONS),
                       help="Default is branch for --focus, all-paths for --compare and full otherwise.")
    group.add_argument("--through", help="Compare through a specific shared ancestor.")
    group.add_argument("--generations", type=lambda s: s if s == "all" else int(s),
                       help="Ancestors or descendants to include, counted from the focus (default 3, or all).")
    group.add_argument("--expand", action="append", default=[], metavar="PERSON",
                       help="Show the next generation for this person. Repeat to follow one line.")
    group.add_argument("--partners", action=argparse.BooleanOptionalAction,
                       help="Defaults off for ancestors, descendants and chromosome lines.")
    group.add_argument("--exclude-in-laws", action="store_true",
                       help="Filter in-law branches without changing the branch or direct-line degree. "
                            "Use --no-partners to hide extra partners too.")
    group.add_argument("--recent", action="store_true", help="Only people without recorded deaths and their connectors.")
    group.add_argument("--hide-addresses", action="store_true",
                       help="Omit event addresses and their citations. Places and coordinates remain visible.")


def _privacy(command):
    privacy = command.add_mutually_exclusive_group()
    privacy.add_argument("--filtered", action="store_true", help="Limit the tree to names of deceased people.")
    privacy.add_argument("--anonymize", action="store_true", help="Replace living people with placeholders.")


def _display(command):
    _privacy(command)
    command.add_argument("--search", default="", help="Look for keywords in records or relationships.")
    command.add_argument("--search-scope", choices=SEARCH_SCOPES, default="all",
                         help="Search the whole tree (default) or only people in the current view.")
    command.add_argument("--media", type=Path, help="Include local images and documents referenced under this directory.")
    command.add_argument("--selection-only", action="store_true", help="Only embed people on the diagram in HTML.")
    group = command.add_argument_group("display and export")
    group.add_argument("--collapse", metavar="PERSON", action="append", default=[],
                       help="Fold relatives exclusively beyond this card. Repeat to fold more branches.")
    group.add_argument("--highlight", metavar="PERSON", help="Trace the path from the focus or first comparison person.")
    group.add_argument("--auto-detail", action="store_true", help="Simplify cards when zooming out in HTML.")
    group.add_argument("--minimap", action=argparse.BooleanOptionalAction, default=True,
                       help="Show a navigation map when the HTML diagram overflows.")
    group.add_argument("--generation-labels", action=argparse.BooleanOptionalAction, default=True,
                       help="Include row labels in the generations layout.")
    group.add_argument("--card-width", type=int, default=0, help="Preferred card width in pixels, 120–480 or 0 for auto.")
    group.add_argument("--horizontal-gap", type=int, default=0, help="Extra horizontal space, 0–160 pixels.")
    group.add_argument("--vertical-gap", type=int, default=0, help="Extra vertical space, 0–160 pixels.")
    group.add_argument("--text-size", type=int, default=100, help="Card text scale, 80–160 percent.")
    group.add_argument("--max-photos", type=int, default=3, help="Portraits per card, 0–3.")
    group.add_argument("--layout", choices=LAYOUTS, default="standard")
    group.add_argument("--view", choices=VIEWS, default="detailed")
    group.add_argument("--font", choices=FONTS, default="default")
    group.add_argument("--width", type=int, default=100, help="Tree width in percent, 60 to 500 in steps of 5.")
    group.add_argument("--content", choices=CONTENTS,
                       help="PDF and SVG use the displayed card images by default. Choose tree to omit them.")
    group.add_argument("--portraits", action=argparse.BooleanOptionalAction,
                       help="Show portrait images on cards. By default only Detailed shows portraits.")
    group.add_argument("--arms", action=argparse.BooleanOptionalAction, default=True,
                       help="Show tagged coats of arms on cards and in the default PDF and SVG exports.")
    group.add_argument("--record-links", choices=RECORD_LINKS, default="thumbnails",
                       help="Mark linked records on family branches and death events in Detailed view (default thumbnails, or choose icons or off).")
    group.add_argument("--appendix", action="store_true", help="Append biographies to a detailed tree export.")
    group.add_argument("--appendix-images", action=argparse.BooleanOptionalAction, default=True,
                       help="Include linked illustrations in the biography appendix (default).")
    for flag in ("compact", "kinship-colors"):
        group.add_argument("--" + flag, action=argparse.BooleanOptionalAction, default=True)
    for flag in ("rounded", "diagonal", "junction-dots", "align-tips", "oldest-at-bottom", "mirror",
                 "white-background", "all-relationships"):
        group.add_argument("--" + flag, action="store_true")


def _graphic_options(command):
    _privacy(command)
    command.set_defaults(language=None)
    command.add_argument("-o", "--output", required=True, type=Path,
                         help="Save a .png (350 dpi), .svg, .pdf or editable .json draft.")
    command.add_argument("--config", type=Path, help="Reopen a JSON draft with the same tree and media.")
    command.add_argument("--layout", choices=GRAPHICS, help="Defaults to tree for extended comparisons or no pair, generations for other pairs.")
    command.add_argument("--third", help="Third descendant in the generations layout.")
    command.add_argument("--route", type=int, help="Path or family number, starting at 1 as in the editor.")
    command.add_argument("--me", help="Reference person for masking.")
    command.add_argument("--mask", type=int, choices=range(4), help="Hide through yourself (0), parents (1), grandparents (2) or great-grandparents (3).")
    command.add_argument("--include-me", action="store_true", help="Show yourself below your parent in generations.")
    command.add_argument("--width", type=int, help="Tree, path or branch spacing, 60 to 500 in steps of 5.")
    command.add_argument("--photos", action=argparse.BooleanOptionalAction, help="Include available images (default on).")
    command.add_argument("--media", type=Path, help="Local directory of linked images.")
    command.add_argument("--cards", type=Path, help="JSON array of person card edits.")
    command.add_argument("--records", type=Path, help="JSON array of documentary evidence rows.")
    command.add_argument("--title", help="Graphic title.")
    command.add_argument("--subtitle", help="Text under the title.")
    command.add_argument("--summary", help="Short callout.")
    command.add_argument("--note", help="Source note.")


def _graphic(args):
    result = export_graphic(args.files, args.output, config=args.config, layout=args.layout, third=args.third,
                            route=args.route, me=args.me, mask=args.mask, include_me=args.include_me,
                            width=args.width, photos=args.photos, media=args.media, cards=args.cards,
                            records=args.records, title=args.title, subtitle=args.subtitle,
                            summary=args.summary, note=args.note, filtered=args.filtered,
                            anonymize=args.anonymize, **_selection(args))
    print(f"Saved {result}.")
    if result.suffix.lower() == ".json":
        print("Keep the draft private. It includes your text and local identifiers.")


def _parser():
    parser = argparse.ArgumentParser(prog="genealib", description="Work with local GEDCOM family trees.")
    commands = parser.add_subparsers(dest="command", required=True)
    maps = commands.add_parser("map", help="Export an event map or inspect its events and missing locations.")
    trees = commands.add_parser("tree", help="Query a family tree or export it to SVG, PDF or HTML.")
    pages = commands.add_parser("view", help="Save and open an interactive HTML tree.")
    check = commands.add_parser("validate", help="Check GEDCOM structure and family links (Node.js 18+).")
    graphics = commands.add_parser("graphic", help="Create a family graphic or reopen a draft using local Chrome or Chromium.")
    for command in (trees, pages, maps, check, graphics):
        command.add_argument("files", type=Path, nargs="*" if command == maps else "+", metavar="FILE", help="One or more GEDCOM files.")
        add_encoding_argument(command)
        if command != check:
            _selectors(command)
    for command in (pages, trees):
        _display(command)
    _graphic_options(graphics)
    pages.add_argument("-o", "--output", type=Path, help="HTML destination (default: local/<tree>.html).")
    pages.add_argument("--no-open", action="store_true", help="Save the page without launching a browser.")
    pages.set_defaults(data=None)
    trees.add_argument("-o", "--output", type=Path, help="Destination .svg, .pdf or .html. Otherwise prints JSON.")
    trees.add_argument("--data", type=Path, help="Write the selected records to a JSON file.")
    trees.add_argument("--find", default="", help="Filter JSON results by partial name or alias.")
    trees.add_argument("--print-mode", choices=PRINT_MODES, help="Print a paginated PDF.")
    trees.add_argument("--paper", choices=("a3", "a4"), default="a4")
    trees.add_argument("--years", action="store_true", help="Include birth and death years on the groups sheet.")
    maps.add_argument("-o", "--output", type=Path, help="Destination .svg, .pdf or interactive .html file.")
    maps.add_argument("--prompt", choices=("json", "gedcom"), help="Print the instructions for locating places.")
    maps.add_argument("--title", help="Map title.")
    maps.add_argument("--bounds", nargs=4, type=float, metavar=("SOUTH", "WEST", "NORTH", "EAST"),
                      help="Southwest and northeast corners in decimal degrees.")
    maps.add_argument("--detailed", action=argparse.BooleanOptionalAction, default=True,
                      help="Show rivers, regional borders and towns (on by default).")
    period = maps.add_mutually_exclusive_group()
    period.add_argument("--century", type=lambda s: s if s == "unknown" else int(s), help="Number or unknown.")
    period.add_argument("--decade", type=int, help="First year, e.g. 1780.")
    maps.add_argument("--event", help="GEDCOM tag, e.g. BIRT, DEAT or MARR.")
    maps.add_argument("--search", default="", help="Search names, places and event types.")
    maps.add_argument("--place", help="Exact place label, or ? for unlocated events.")
    maps.add_argument("--person", action="append", help="Name or person ID. Repeat to select a group.")
    maps.add_argument("--reference", help="Reference person for generation filters.")
    maps.add_argument("--generation", type=lambda s: s if s == "other" else int(s),
                      help="Signed distance from reference, e.g. -1 for parents, 1 for children, or other.")
    maps.add_argument("--data", type=Path, help="JSON report including names, events, pins and match suggestions.")
    maps.add_argument("--export-missing", type=Path, help="Save only missing place names to a JSON template.")
    maps.add_argument("--exclude-place", action="append", default=[], help="Omit an original place from the template.")
    maps.add_argument("--coordinates", type=Path, help="Import a reviewed locations JSON for this run.")

    return parser


def main(argv=None):
    parser = _parser()
    args = parser.parse_args(argv)
    try:
        for name in ("data", "export_missing"):
            path = getattr(args, name, None)
            if path and path.suffix.lower() != ".json":
                raise ValueError("Choose a .json file for data or missing locations.")
        if args.command == "map":
            _map(args)
        elif args.command == "graphic":
            _graphic(args)
        elif args.command == "validate":
            counts = validate(args.files, encoding=args.encoding)
            print(f"Validated {counts['people']} people and {counts['families']} family groups.")
        else:
            _tree(args)
    except ModuleNotFoundError as error:
        parser.exit(1, f"genealib {args.command}: Missing {error.name}. Install the package with python3 -m pip install .\n")
    except (OSError, ValueError, RuntimeError) as error:
        parser.exit(1, f"genealib {args.command}: {error}\n")
