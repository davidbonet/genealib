"""Tree selection, local pages and the offline viewer's vector exports."""

from base64 import b64decode, b64encode
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

from ._runtime import _engine, _inputs, _paths, _selection
from ._viewer import check_output, _source_options, read_tree, standalone_page, standalone_page_json, write_page

LAYOUTS = ("standard", "generations", "pedigree", "fan", "wildwood")
VIEWS = ("basic", "dates-places", "detailed")
CONTENTS = ("tree", "shown", "portraits", "profiles")
RECORD_LINKS = ("off", "icons", "thumbnails")
PRINT_MODES = ("diagram", "groups", "families", "branches", "book")
SEARCH_SCOPES = ("all", "visible")
FONTS = {"default": "", "Arial": "Arial, sans-serif", "Georgia": "Georgia, serif",
         "Times New Roman": "Times New Roman, serif", "Verdana": "Verdana, sans-serif"}


def validate(source, *, encoding=None):
    """Parse one GEDCOM path or an ordered sequence in strict mode.

    UTF-8 and BOM-marked UTF-16 open automatically. For non-ASCII files
    labeled ANSEL, confirm ``encoding="ansel"``, ``"windows-1252"`` or ``"utf-8"``.
    For several files supply a sequence in order, using ``"auto"`` for the others.

    Returns a dictionary with integer ``people`` and ``families`` counts after
    automatic identifier matching. Checks structure and links. Historical
    accuracy and the identity of possible matches still require review.

    Raises:
        ValueError: Empty input or invalid GEDCOM structure.
        OSError: An input file cannot be read.
        RuntimeError: Node.js is unavailable. Validation needs Node.js 18+.
    """
    tree = read_tree(_paths(source), strict=True, encoding=encoding, counts_only=True)
    return {"people": tree["people"], "families": tree["families"]}


def _search_options(search, search_scope):
    if search_scope not in SEARCH_SCOPES:
        raise ValueError("Use 'all' or 'visible' for search_scope.")
    return dict(search=search, search_scope=search_scope)


def _navigation(collapse, highlight):
    if isinstance(collapse, str):
        collapse = [collapse]
    if not isinstance(collapse, (list, tuple)) or not all(isinstance(s, str) and s for s in collapse):
        raise ValueError("Choose names or person IDs to collapse.")
    if highlight is not None and (not isinstance(highlight, str) or not highlight):
        raise ValueError("Choose a name or person ID to highlight.")
    return dict(collapse=list(collapse), highlight=highlight)


def tree_data(source, *, encoding=None, language="en", matches=(), filtered=False, anonymize=False,
              focus=None, scope=None, compare=None, through=None, compare_descendants=None, compare_ancestors=False,
              partners=None, recent=False, exclude_in_laws=False,
              generations=None, expand=(), collapse=(), highlight=None, find="", search="", search_scope="all", hide_addresses=False):
    """Return the selection, relationships, events, biographies and match suggestions.

    Pass a path or an ordered sequence of paths. Confirm legacy file
    encodings with ``encoding`` as in ``validate``. Set ``language`` to ``en``,
    ``es``, ``ca``, ``ru`` or ``el`` for localized labels, kinship and available
    GEDCOM translations. Recognized English dates such as ``May 14, 1839``
    are formatted and compared like GEDCOM dates. Search names with ``find``
    before passing an exact name or report ID to ``focus`` or a pair to
    ``compare``. With a pair, ``compare_descendants`` accepts two choices
    of ``"none"``, ``"children"`` or ``"all"``, one per person in order.
    Set ``compare_ancestors=True`` to follow the ancestors of each shared
    ancestor in the selected paths. The original relationship stays the same.
    For a branch or direct line, set ``exclude_in_laws=True`` to keep the
    selected degree and omit in-law branches. Set ``partners=False`` to
    hide additional partners too.
    For ancestors or descendants choose a positive generation
    count (default 3) or ``"all"``. Expand visible people in order.
    Use ``collapse`` with a name, ID or list to fold exclusive branches.
    With a focus or pair, ``highlight`` requests the shortest visible
    path from the reference to a person, returned as ``highlight_path``.

    The result is a JSON-compatible dictionary. A keyword search covers the
    whole privacy edition and marks each match with ``in_view``. Set
    ``search_scope="visible"`` to limit it to the current diagram. A report
    can contain personal names, notes and citations. Set ``hide_addresses=True``
    to omit event addresses and their citations while keeping places and
    coordinates. Private family rows list uncertain child IDs separately
    in ``challenged``. These links are excluded from ``edges`` and kinship
    calculations. No files are written.

    Raises:
        ValueError: Invalid input, incompatible selectors or an ambiguous person.
        OSError: An input file cannot be read.
    """
    options = _selection(language, matches, focus, compare, through, scope, partners, recent,
                         filtered, anonymize, generations, expand, hide_addresses, compare_descendants, compare_ancestors,
                         exclude_in_laws=exclude_in_laws)
    options.update(_navigation(collapse, highlight), **_search_options(search, search_scope))
    with _engine() as engine:
        return engine.call("batchTree", _inputs(_paths(source), encoding, engine), dict(options, find=find), True)


def _renderer():
    override = os.environ.get("GENEALIB_CHROME")
    candidates = [override] if override else [
        "chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "chrome", "msedge",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ]
    if not override and os.name == "nt":
        for key in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
            if key in os.environ:
                candidates.extend(str(Path(os.environ[key]) / subpath) for subpath in
                                  ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"))
    for name in candidates:
        exe = shutil.which(name)
        if exe:
            return exe
    raise RuntimeError("Graphics and tree PDF and SVG exports require Chrome or Chromium. Set GENEALIB_CHROME to the executable.")


def _render_page(page, fmt):
    # Use the installed layout engine for DOM text measurement, SVG and jsPDF.
    # The viewer's CSP blocks network requests. No server, remote debugging
    # port, browser extensions or personal browser profile are involved.
    exe = _renderer()
    with TemporaryDirectory(prefix="genealib-") as directory:
        folder = Path(directory).resolve()
        source = folder / "tree.html"
        # Chrome prints a page once it has loaded. An open frame keeps this one
        # loading until the viewer replaces the body with the finished export,
        # or a script fails while the page is still being read.
        wait = """<script>{
          const frame = document.body.appendChild(document.createElement('iframe'));
          frame.contentDocument.open();
          addEventListener('error', () => { if (document.readyState === 'loading') frame.remove(); });
        }</script>"""
        source.write_text(page.replace("<body>", "<body>" + wait, 1), encoding="utf-8")
        command = [
            exe, "--headless", "--no-first-run", "--no-default-browser-check",
            "--disable-extensions", "--disable-background-networking", "--disable-sync",
            "--user-data-dir=" + str(folder / "profile"), "--window-size=1440,960",
            # Edge can restart itself on Windows, which loses the printed page.
            "--edge-skip-compat-layer-relaunch", "--dump-dom", source.as_uri(),
        ]
        try:
            run = subprocess.run(command, capture_output=True, timeout=180)
        except subprocess.TimeoutExpired:
            raise RuntimeError("The local tree renderer timed out.") from None
        marker = re.search(rb'<body[^>]*>GenealibFile:([A-Za-z0-9+/=]+)</body>', run.stdout)
        if not marker or run.returncode:
            error = re.search(rb'<body[^>]*>GenealibError:([^<]+)</body>', run.stdout)
            reason = error[1].decode("utf-8", "replace") if error else "Check your local Chrome or Chromium installation."
            raise RuntimeError("Could not render the tree. " + reason)
        content = b64decode(marker[1], validate=True)
        headers = {"SVG": b"<svg", "PDF": b"%PDF-", "PNG": b"\x89PNG\r\n\x1a\n", "JSON": b"{"}
        if not content.startswith(headers[fmt]):
            raise RuntimeError("The local renderer did not return the requested format.")
        return content


def _media(tree, folder, sources, destination=None):
    root = Path(folder).resolve(strict=True)
    if not root.is_dir():
        raise ValueError("Choose a media directory.")
    types = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif",
             ".webp": "image/webp", ".pdf": "application/pdf", ".md": "text/markdown"}
    files, keys = {}, {}
    directories = [p.resolve().parent for p in sources]
    shared = tree.get("selectionOnly")

    def bundle_story_images(text, base):
        for match in re.finditer(r'!\[[^\]]*\]\((?:<([^>]+)>|([^)"]+?))(?:\s+"[^"]*")?\)', text):
            raw_img = (match.group(1) or match.group(2) or "").strip()
            norm = raw_img.replace("\\", "/")
            if norm.startswith("./"):
                norm = norm[2:]
            img_path = Path(norm)
            img_mime = types.get(img_path.suffix.lower())
            if not img_mime or not img_mime.startswith("image/"):
                continue
            if img_path.is_absolute() or ".." in img_path.parts or ":" in norm:
                continue
            resolved = (base / img_path).resolve()
            if not resolved.is_relative_to(root) or not resolved.is_file():
                continue
            if destination and destination.exists() and destination.samefile(resolved):
                continue
            if norm not in files:
                files[norm] = [img_mime, b64encode(resolved.read_bytes()).decode("ascii")]

    def attachments(item):
        raw = item["path"]
        path = Path(raw.replace("\\", "/"))
        suffix = path.suffix.lower()
        mime = types.get(suffix)
        separate = item.get("inlineFiles")
        indexes = [item.get("fileIndex", 0), *(separate or item.get("otherFiles", []))]
        found = set()
        if mime and not path.is_absolute() and ".." not in path.parts and ":" not in raw:
            for index in indexes:
                # A folder import can contain two different photos at the same
                # relative path. Resolve each against its own GEDCOM directory.
                base = directories[index]
                if len(sources) == 1 or not base.is_relative_to(root):
                    base = root
                file = (base / path).resolve()
                if file in found or not file.is_relative_to(root) or not file.is_file():
                    continue
                if destination and destination.exists() and destination.samefile(file):
                    raise ValueError("Choose a destination separate from linked media.")
                if file not in keys:
                    key = f"media/{len(files)}{suffix}" if shared or len(sources) > 1 else raw
                    keys[file] = key
                    raw_bytes = file.read_bytes()
                    files[key] = [mime, b64encode(raw_bytes).decode("ascii")]
                    if suffix == ".md":
                        bundle_story_images(raw_bytes.decode("utf-8", "replace"), base)
                found.add(file)
                copy = dict(item, path=keys[file])
                for key in ("fileIndex", "inlineFiles", "otherFiles"):
                    copy.pop(key, None)
                yield copy
                if not separate:
                    break
        if not found and not shared:
            yield item

    for record in tree["people"] + tree["families"] + tree["collections"]:
        for group in [record, *record.get("notes", [])]:
            group["media"] = [copy for item in group["media"] for copy in attachments(item)]
    return files


def _prepare_tree(paths, options, media, destination=None, encoding=None):
    """Resolve the same people, matching policy and attachments for both editors."""
    with _engine() as engine:
        inputs = _inputs(paths, encoding, engine)
        data = engine.call("batchTree", inputs, options, False)
    tree = data["tree"]
    preset = tree["preset"] = data["preset"]
    source_info = _source_options(paths, inputs, options["matches"], private=tree["privateEdition"],
                                  media=media, encoding=encoding)
    if tree["privateEdition"]:
        if media:
            preset["files"] = _media(tree, media, paths, destination)
        elif source_info["demo"]:
            preset["demo"] = True
        elif options.get("selection_only"):
            for record in tree["people"] + tree["families"]:
                for group in [record, *record["notes"]]:
                    group["media"] = []
    return tree, source_info


def _prepare_tree_json(paths, options, preset_updates, include_source, encoding=None):
    """Build preload JSON directly in V8 when Python does not need to inspect records."""
    with _engine() as engine:
        inputs = _inputs(paths, encoding, engine)
        source_info = _source_options(paths, inputs, options["matches"],
                                      private=not (options.get("filtered") or options.get("anonymize")),
                                      media=False, encoding=encoding)
        return engine.call(
            r"""((inputs, options, updates, sourceInfo, includeSource) => {
              const data = batchTree(inputs, options, false);
              const tree = data.tree;
              const preset = tree.preset = data.preset;
              if (tree.privateEdition && sourceInfo.demo) preset.demo = true;
              Object.assign(preset, updates);
              if (includeSource) tree.source = sourceInfo;
              return JSON.stringify(tree).replace(/</g, '\\u003c');
            })""",
            inputs, options, preset_updates, source_info, include_source,
        )


def export_tree(source, output, *, encoding=None, focus=None, compare=None, through=None, scope=None,
                compare_descendants=None, compare_ancestors=False,
                partners=None, recent=False, exclude_in_laws=False, filtered=False, anonymize=False, matches=(),
                language="en", layout="standard", view="detailed", width=100, font="default",
                compact=True, rounded=False, diagonal=False, junction_dots=False, align_tips=False,
                oldest_at_bottom=False, mirror=False, white_background=False, kinship_colors=True,
                all_relationships=False, content=None, portraits=None, arms=True, record_links="thumbnails", appendix=False,
                appendix_images=True, media=None, print_mode=None,
                paper="a4", years=False, search="", search_scope="all",
                generations=None, expand=(), selection_only=False, hide_addresses=False,
                collapse=(), highlight=None, generation_labels=True, auto_detail=False, minimap=True,
                card_width=0, horizontal_gap=0, vertical_gap=0, text_size=100, max_photos=3):
    """Save a standalone .html, a vector .svg or a .pdf of a selected tree.

    Pass one path or an ordered sequence as ``source``. Use the same
    ``encoding`` as in ``tree_data`` for legacy files. The output extension
    selects the format. Returns the destination as a ``pathlib.Path`` after
    writing it. Existing exports can be replaced. Set ``width`` to a
    percentage from 60 to 500 in steps of 5 to adjust branch spacing.
    Use ``exclude_in_laws=True`` to filter a branch or direct line
    without changing its degree. The partner switch remains independent.
    With a comparison, use ``compare_descendants=("children", "all")``
    to add the first person's children and all descendants of the second.
    Set ``compare_ancestors=True`` to include earlier generations above
    the shared ancestors. With ``through``, only that person's lines extend.

    HTML includes the whole privacy edition unless ``selection_only=True``.
    Set ``hide_addresses=True`` to omit event addresses and their citations
    from the output, including embedded data. Places and coordinates remain.
    Selected records can contain notes or photos mentioning other people.
    Use ``media`` to load referenced files from a local directory. Coats of
    arms appear on cards by default. Portraits follow the detailed view
    unless you set ``portraits`` explicitly. PDF and SVG use the displayed
    card images by default. Set ``content="tree"`` to omit them. Privacy
    editions, pedigree diagrams, fan charts and grouped sheets default to
    tree only. Use ``layout="fan"`` with ``focus`` to draw one person's
    ancestors in a 360-degree chart split into four 90-degree colored
    grandparent branches. Repeated ancestors appear in every slot so
    differences in branch depth stand out immediately. Fan layout defaults
    to ``scope="ancestors"``, ``partners=False`` and ``generations="all"``,
    with no fixed generation cap and a safety slot budget only for extreme
    pedigree collapse.
    Set ``appendix=True`` to add biographies below a detailed diagram.
    Set ``appendix_images=False`` for a text-only appendix. Card portraits
    and coats of arms follow the diagram settings independently.
    Linked records appear as thumbnails on family branches and death events
    in Detailed view and As shown exports by default (``record_links="thumbnails"``).
    Use ``record_links="icons"`` for small icons or ``"off"`` to hide them.
    Pass a name, ID or list in ``collapse`` to hide exclusive branches.
    ``highlight`` traces a person back to the focus or first comparison person.
    Use ``layout="generations"`` for aligned rows with optional generation
    labels. ``card_width`` sets a preferred card width in pixels (0 for auto,
    otherwise 120–480). Add 0–160 pixels with ``horizontal_gap`` and
    ``vertical_gap``. ``text_size`` is 80–160 percent. ``max_photos``
    limits portraits per card to 0–3. HTML can simplify cards on zoom
    (``auto_detail``) and shows a draggable ``minimap`` when zoomed in.
    Print layouts require PDF. Use ``print_mode="branches"`` for linked
    multi-generation diagrams with an index.
    Only tree PDF and SVG require a local renderer.

    Raises:
        ValueError: Invalid selection, format, display options or destination.
        RuntimeError: Chrome or Chromium is missing, failed or timed out.
        OSError: An input, attachment or destination cannot be accessed.
    """
    output = Path(output)
    paths = _paths(source)
    fmt = output.suffix[1:].upper()
    if fmt not in ("HTML", "SVG", "PDF"):
        raise ValueError("Choose an .html, .svg or .pdf output path.")
    check_output(output, paths)
    if selection_only and fmt != "HTML":
        raise ValueError("Use selection_only for interactive HTML trees.")
    if content is None:
        tree_only = filtered or anonymize or layout in ("pedigree", "fan") or print_mode == "groups"
        content = "tree" if tree_only else "shown"
    if layout not in LAYOUTS or view not in VIEWS or font not in FONTS or content not in CONTENTS:
        raise ValueError("Unsupported layout, view, font or export content.")
    if layout == "fan":
        if not focus or compare:
            raise ValueError("Fan layout requires a single focus person.")
        if scope is None:
            scope = "ancestors"
        elif scope != "ancestors":
            raise ValueError("Fan layout only supports the ancestors scope.")
        if partners is None:
            partners = False
        elif partners:
            raise ValueError("Fan layout does not include extra partners.")
        if generations is None:
            generations = "all"
        if recent or exclude_in_laws:
            raise ValueError("Fan layout does not support recent or exclude_in_laws.")
        if expand or collapse or highlight:
            raise ValueError("Fan layout does not support expand, collapse or highlight.")
    if record_links not in RECORD_LINKS:
        raise ValueError("Choose off, icons or thumbnails for record_links.")
    if type(width) is not int or width not in range(60, 501, 5):
        raise ValueError("Use a tree width from 60 to 500 in steps of 5.")
    if print_mode and (fmt != "PDF" or print_mode not in PRINT_MODES or paper not in ("a3", "a4")):
        raise ValueError("Print layouts require a PDF and A3 or A4 paper.")
    if appendix and (print_mode or view != "detailed" or content not in ("tree", "shown") or layout in ("pedigree", "fan")):
        raise ValueError("Append biographies to a detailed diagram with content set to shown or tree.")
    if (filtered or anonymize) and (content != "tree" or media or appendix or years):
        raise ValueError("Media, biographies and dates require the full edition.")
    for key, value, minimum, maximum in (
        ("card_width", card_width, 120 if card_width else 0, 480),
        ("horizontal_gap", horizontal_gap, 0, 160), ("vertical_gap", vertical_gap, 0, 160),
        ("text_size", text_size, 80, 160), ("max_photos", max_photos, 0, 3),
    ):
        if type(value) is not int or not minimum <= value <= maximum:
            raise ValueError(f"Use an integer from {minimum} to {maximum} for {key}.")
    if print_mode in ("families", "branches") and content == "profiles":
        raise ValueError("Family pages support tree, shown or portraits.")
    options = _selection(language, matches, focus, compare, through, scope, partners, recent,
                         filtered, anonymize, generations, expand, hide_addresses, compare_descendants, compare_ancestors,
                         exclude_in_laws=exclude_in_laws)
    options.update(_navigation(collapse, highlight), selection_only=selection_only)
    search_options = _search_options("" if selection_only else search, search_scope)
    preset_updates = dict(layout=layout, view=view, width=width, font=FONTS[font], compact=compact,
                          rounded=rounded, diagonal=diagonal, junction_dots=junction_dots, align_tips=align_tips,
                          oldest_at_bottom=oldest_at_bottom, mirror=mirror, white_background=white_background,
                          kinship_colors=kinship_colors, all_relationships=all_relationships, content=content,
                          portraits=portraits, arms=arms, record_links=record_links,
                          generation_labels=generation_labels, auto_detail=auto_detail, minimap=minimap,
                          card_width=card_width, horizontal_gap=horizontal_gap, vertical_gap=vertical_gap,
                          text_size=text_size, max_photos=max_photos,
                          appendix=appendix, appendix_images=appendix_images, print_mode=print_mode,
                          paper=paper, years=years, **search_options)
    if not media and not selection_only:
        if fmt != "HTML":
            preset_updates["render"] = fmt
        page = standalone_page_json(_prepare_tree_json(paths, options, preset_updates, fmt == "HTML", encoding=encoding))
        if fmt == "HTML":
            write_page(output, page)
        else:
            content = _render_page(page, fmt)
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_bytes(content)
        return output
    tree, source_info = _prepare_tree(paths, options, media, destination=output, encoding=encoding)
    preset = tree["preset"]
    preset.update(preset_updates)
    if fmt == "HTML":
        if not selection_only:
            tree["source"] = source_info
        write_page(output, standalone_page(tree))
    else:
        preset["render"] = fmt
        content = _render_page(standalone_page(tree), fmt)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(content)
    return output


def view(source, output=None, *, open_browser=True, **options):
    """Save an interactive HTML tree and return its ``pathlib.Path``.

    Accepts the HTML options of ``export_tree``. With no output path, uses
    ``local/`` and the first input's stem with a suffix for a privacy mode.
    By default the system browser is asked to open the file after writing.
    Pass ``open_browser=False`` for scripts and headless jobs.
    """
    import webbrowser

    paths = _paths(source)
    if not output:
        suffix = "-anonymized" if options.get("anonymize") else "-filtered" if options.get("filtered") else ""
        output = Path("local") / (paths[0].stem + suffix + ".html")
    if Path(output).suffix.lower() != ".html":
        raise ValueError("Choose an .html output path.")
    path = export_tree(paths, output, **options)
    if open_browser:
        webbrowser.open(path.resolve().as_uri())
    return path
