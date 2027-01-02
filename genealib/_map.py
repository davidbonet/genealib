"""The packaged map runs the offline viewer's code in an isolated V8 context."""

import gzip
import json
from pathlib import Path

from ._viewer import _source_options, check_output, standalone_page, write_page
from ._runtime import LANGUAGES, SCRIPTS, VENDOR, _engine, _paths, _selection, _inputs


def _options(*, century=None, decade=None, event=None, language="en", bounds=None,
             person=None, reference=None, generation=None, search="", place=None,
             matches=(), exclude=(), detailed=True, focus=None, compare=None, through=None, compare_descendants=None,
             compare_ancestors=False, scope=None, partners=None, recent=False, exclude_in_laws=False,
             generations=None, expand=(), hide_addresses=False):
    selection = _selection(language, matches, focus, compare, through, scope, partners, recent,
                           generations=generations, expand=expand, hide_addresses=hide_addresses,
                           compare_descendants=compare_descendants, compare_ancestors=compare_ancestors,
                           exclude_in_laws=exclude_in_laws)
    if century == "unknown":
        century = "?"
    if century not in (None, "?") and (type(century) is not int or not 1 <= century <= 100):
        raise ValueError("Century must be an integer between 1 and 100 or 'unknown'.")
    if decade is not None:
        if century is not None or type(decade) is not int or decade < 100 or decade > 9990 or decade % 10:
            raise ValueError("Use a decade such as 1780 without a century filter.")
    if generation is not None:
        if not reference or (type(generation) is not int and generation not in ("other", "?")):
            raise ValueError("Use a reference person and a signed generation number or 'other'.")
        generation = "?" if generation == "other" else str(generation)
    if event is not None and not isinstance(event, str):
        raise ValueError("Use a GEDCOM event tag.")
    if isinstance(person, str):
        person = [person]
    if isinstance(exclude, str):
        exclude = [exclude]
    for values in (person, exclude):
        if values is not None and (not isinstance(values, (tuple, list)) or not all(isinstance(v, str) for v in values)):
            raise ValueError("Provide a name or a list of names.")
    return dict(century=century, decade=decade, event=event.upper() if event else None,
                bounds=bounds, person=person or [], reference=reference,
                generation=generation, search=search, place=place,
                exclude=exclude, detailed=detailed, **selection)


def _query(engine, inputs, coordinates, options, report):
    if isinstance(coordinates, (str, Path)):
        locations = Path(coordinates).read_text(encoding="utf-8-sig")
    else:
        locations = json.dumps(coordinates if coordinates is not None else [], allow_nan=False)
    # Pass untrusted text as values, never as executable code.
    return engine.call("batchMap", inputs, options, locations, report)


def map_coordinate_prompt(*, language="en", gedcom=False):
    """Return a localized string of instructions for completing missing coordinates.

    The default describes a JSON array. Pass ``gedcom=True`` for instructions
    to update a separate GEDCOM copy. This function neither reads files nor
    calls a geocoding service. Unsupported language codes raise ``ValueError``.
    """
    if language not in LANGUAGES:
        raise ValueError("Language must be en, es, ca, ru or el.")
    with _engine() as engine:
        return engine.call("((language, gedcom) => { viewerLanguage = language; return mapCoordinatePrompt(gedcom); })",
                           language, gedcom)


def map_data(source, *, encoding=None, coordinates=None, **filters):
    """Return filtered events, people, pins, bounds, decades and unlocated places.

    Accepts one GEDCOM path or a sequence, ``encoding`` and the filters of ``export_map``.
    Event dates use the selected language, including recognized English dates
    such as ``May 14, 1839``. Set ``hide_addresses=True`` to omit event
    addresses and their citations while keeping places and coordinates.
    The JSON-compatible result can include personal data. Use ``result["missing"]``
    for the locations-only rows. Pass ``exclude`` as one original place label
    or a list to omit rows from that template. Other results are unaffected.
    An empty selection returns an empty event list.

    Raises:
        ValueError: Invalid selectors, event tag, bounds or coordinate data.
        OSError: An input file cannot be read.
    """
    with _engine() as engine:
        return _query(engine, _inputs(_paths(source), encoding, engine), coordinates, _options(**filters), True)


def _render(engine, pins, options, fmt):
    def load(data):
        engine.eval(f"globalThis.buffer = new Uint8Array({len(data)})")[:] = data

    engine.eval((VENDOR / "jspdf.umd.min.js").read_text(encoding="utf-8"))
    engine.eval((SCRIPTS / "map_export.js").read_text(encoding="utf-8"))
    load((VENDOR / "DejaVuSans.ttf").read_bytes())
    engine.eval("const atlas = {}, mapFont = binaryString(buffer);")
    load(gzip.decompress((VENDOR / "map-shapes.gz").read_bytes()))
    engine.eval("atlas.shapes = atlasShapes(buffer); void 0")
    if options["detailed"]:
        load(gzip.decompress((VENDOR / "map-towns.gz").read_bytes()))
        engine.eval("atlas.towns = atlasTowns(buffer); void 0")
    with gzip.open(VENDOR / "map-names.gz", "rt", encoding="utf-8") as file:
        engine.call("(text => { atlas.names = JSON.parse(text); return true; })", file.read())
    engine.call("((pins, options) => { globalThis.job = {pins,options}; return true; })", pins, options)
    result = engine.eval("mapVector(job.pins,atlas,mapFont,job.options,'" + fmt + "')")
    return result.encode("utf-8") if fmt == "svg" else bytes(result)


def export_map(source, output, *, encoding=None, title=None, bounds=None, century=None, decade=None,
               event=None, person=None, reference=None, generation=None, place=None,
               search="", language="en", coordinates=None, matches=(), detailed=True,
               focus=None, compare=None, through=None, compare_descendants=None, compare_ancestors=False,
               scope=None, partners=None, recent=False, exclude_in_laws=False,
               generations=None, expand=(), hide_addresses=False):
    """Write a local .svg, .pdf or interactive .html page from one GEDCOM or a sequence of GEDCOMs.

    Returns the output as a ``pathlib.Path``. The extension selects the
    format. HTML embeds the entire tree and presets the initial map.
    Confirm legacy file encodings with ``encoding`` as in ``validate``.
    Vector maps use the packaged renderer without launching a browser.

    Pass ``bounds=((south, west), (north, east))`` or the viewer's copied
    string. Use ``person`` for one name or ID or a list. Negative generations
    select ancestors of ``reference``. Supply ``coordinates`` as a JSON path or
    row list. Set ``detailed=False`` to hide rivers, regions and town labels.
    Set ``exclude_in_laws=True`` to filter a branch or direct line while
    retaining the selected degree, as in ``tree_data``.
    For comparisons, ``compare_descendants`` selects additional people
    in the same order as ``compare``, as in ``tree_data``. Use
    ``compare_ancestors=True`` to include the shared ancestors’ earlier generations.
    Set ``hide_addresses=True`` to omit event addresses and their citations
    from embedded data. Places and coordinates remain visible.

    Raises:
        ValueError: Invalid options, no matching events or no plottable pins
            for a vector export.
        OSError: A file cannot be read or written.
    """
    output = Path(output)
    fmt = output.suffix.lower()[1:]
    if fmt not in ("svg", "pdf", "html"):
        raise ValueError("Use a .svg, .pdf or .html output path.")
    paths = _paths(source)
    check_output(output, paths + ([Path(coordinates)] if isinstance(coordinates, (str, Path)) else []))
    options = _options(century=century, decade=decade, event=event, language=language,
                       bounds=bounds, person=person, reference=reference, generation=generation,
                       search=search, place=place, matches=matches, detailed=detailed,
                       focus=focus, compare=compare, through=through, scope=scope, partners=partners, recent=recent,
                       generations=generations, expand=expand, hide_addresses=hide_addresses,
                       compare_descendants=compare_descendants, compare_ancestors=compare_ancestors,
                       exclude_in_laws=exclude_in_laws)
    with _engine() as engine:
        inputs = _inputs(paths, encoding, engine)
        if title is None:
            title = engine.call("(lang => { viewerLanguage = lang; return ui('Family events'); })", language)
        title = " ".join(title.split())
        if not title or not title.isprintable():
            raise ValueError("Provide a printable map title.")
        options["title"] = title
        if fmt == "html":
            tree = _query(engine, inputs, coordinates, options, "html")
            tree["source"] = _source_options(paths, inputs, options["matches"], encoding=encoding)
            tree["initialMap"]["demo"] = tree["source"]["demo"]
            write_page(output, standalone_page(tree))
            return output
        data = _query(engine, inputs, coordinates, options, False)
        if not data["pins"]:
            raise ValueError("No matching events with a place and valid MAP/LATI/LONG coordinates.")
        if bounds is not None:
            options["bounds"] = engine.call("mapBounds", bounds)
        content = _render(engine, data["pins"], options, fmt)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(content)
    return output
