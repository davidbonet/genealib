"""Reproduce the graphic editor's preview with the bundled offline viewer."""

import json
from pathlib import Path

from ._runtime import _pair, _paths, _selection
from ._tree import _prepare_tree, _render_page
from ._viewer import check_output, standalone_page, write_page

GRAPHICS = ("tree", "generations", "paths", "branches", "records")


def _settings(value, inputs):
    if isinstance(value, (str, Path)):
        path = Path(value)
        inputs.append(path)
        value = json.loads(path.read_text(encoding="utf-8-sig"))
        if value is None:
            raise ValueError("Provide a graphic draft or an array of edits.")
    return value


def _rows(rows, kind):
    if rows is None:
        return
    if not isinstance(rows, (list, tuple)) or not all(isinstance(row, dict) for row in rows):
        raise ValueError(f"Provide a JSON array of {kind}.")
    for row in rows:
        if kind == "cards":
            if not isinstance(row.get("person"), str) or not row["person"]:
                raise ValueError("Each card needs a person.")
            allowed = {"person", "name", "caption", "image"}
        else:
            allowed = {"heading", "name", "description", "citation", "images"}
            images = row.get("images", [])
            if not isinstance(images, (list, tuple)) or len(images) > 2:
                raise ValueError("Use up to two images per record.")
        if set(row) - allowed:
            raise ValueError(f"Unknown field in {kind}. Use {', '.join(sorted(allowed))}.")


def export_graphic(source, output, *, encoding=None, config=None, layout=None, focus=None, compare=None, through=None,
                   compare_descendants=None, compare_ancestors=False, scope=None, generations=None, expand=(),
                   recent=False, partners=None, exclude_in_laws=False, third=None,
                   route=None, me=None, mask=None, include_me=False, width=None, photos=None,
                   title=None, subtitle=None, summary=None, note=None, cards=None, records=None,
                   language=None, matches=(), filtered=False, anonymize=False, hide_addresses=False, media=None):
    """Export a graphic or editable draft using local Chrome or Chromium.

    Pass a GEDCOM path or ordered sequence and a destination ending in .png
    (350 dpi), .svg, .pdf or .json. Return the resulting pathlib.Path.
    Confirm legacy file encodings with ``encoding`` as in ``validate``.
    With a comparison the default layout is "generations". Passing
    ``compare_ancestors=True`` or ``compare_descendants`` as in ``tree_data``
    selects the "tree" layout.
    Without a comparison the default is "tree". In that layout,
    ``exclude_in_laws=True`` filters a branch or direct line as in ``tree_data``.
    Select "paths" for all routes, "branches" for one ancestral family
    or "records" for documentary evidence. Route numbers start at one, as in
    the editor. Use names or IDs for people. Set me and mask (0 through 3)
    together to hide names and images through a generation.

    Pass a saved JSON draft or dictionary as config to restore the graphic
    with the original inputs, language, media and matching choices. The title,
    subtitle, summary and note can be replaced. For a new graphic, cards and
    records accept lists of dictionaries or JSON paths. Each card needs a
    person and can set name, caption and image. Records can have heading,
    name, description, citation and up to two images. Use exact image titles
    or one-based thumbnail numbers. Zero means no image.

    Drafts include custom text and local identifiers. Check free text and
    selected documents separately before sharing a finished graphic.

    Raises:
        ValueError: Invalid options, inputs or destination.
        RuntimeError: The renderer failed or could not apply the draft.
        OSError: A source, attachment or output could not be accessed.
    """
    paths, output = _paths(source), Path(output)
    fmt = output.suffix[1:].upper()
    if fmt not in ("SVG", "PNG", "PDF", "JSON"):
        raise ValueError("Choose a .png, .svg, .pdf or .json graphic destination.")
    inputs = list(paths)
    settings = _settings(config, inputs)
    cards = _settings(cards, inputs)
    records = _settings(records, inputs)
    check_output(output, inputs)
    if config is not None:
        if not isinstance(settings, dict) or settings.get("format") != "genealib-graphic" or settings.get("version") != 1:
            raise ValueError("Choose a Genealib graphic draft (version 1).")
        overrides = (layout, focus, compare, through, compare_descendants, scope, generations, partners,
                     third, route, me, mask, width, photos, cards, records)
        if (any(v is not None for v in overrides) or expand or recent or exclude_in_laws
                or include_me or compare_ancestors):
            raise ValueError("Use the draft's selection and layout with config. Only text overrides are supported.")
        settings = dict(settings)
        language = language or settings.get("language")
        if language != settings.get("language"):
            raise ValueError("Use the draft's language.")
    else:
        if compare_descendants is not None or compare_ancestors:
            if layout not in (None, "tree") or records is not None:
                raise ValueError("Use compare_descendants and compare_ancestors only with the tree layout.")
            layout = "tree"
        layout = layout or ("records" if records is not None else "generations" if compare else "tree")
        if layout not in GRAPHICS:
            raise ValueError("Choose a supported graphic layout.")
        if layout in ("generations", "paths", "branches") and (not _pair(compare) or compare[0] == compare[1]):
            raise ValueError("Choose two different people to compare.")
        if layout != "tree" and (scope or recent or exclude_in_laws or generations is not None or expand):
            raise ValueError("Use scope, recent, exclude_in_laws, generations or expand with the tree layout.")
        if focus and layout not in ("tree", "records"):
            raise ValueError("Use focus with the tree or records layout.")
        if layout != "generations" and (third or include_me):
            raise ValueError("Use third or include_me with the generations layout.")
        if route is not None and (layout in ("tree", "records") or type(route) is not int or route < 1):
            raise ValueError("Choose a positive route number for generations, paths or branches.")
        if width is not None and (type(width) is not int or width not in range(60, 501, 5)
                                  or layout in ("records", "generations")):
            raise ValueError("Use width from 60 to 500 in steps of 5 with tree, paths or branches.")
        if any(v is not None and (not isinstance(v, str) or not v.strip()) for v in (third, me, focus, through)):
            raise ValueError("Choose a person by name or ID.")
        if (mask is None) != (me is None) or mask is not None and (type(mask) is not int or mask not in range(4)):
            raise ValueError("Set me and mask together with a depth from 0 to 3.")
        if include_me and not me:
            raise ValueError("Set me and mask with include_me.")
        if layout == "records" and (me or cards is not None or partners is not None or through):
            raise ValueError("Edit record text and images directly. Card options do not apply to records.")
        if records is not None and layout != "records":
            raise ValueError("Use the records layout for documentary evidence.")
        _rows(cards, "cards")
        _rows(records, "records")
        if photos is False and any(row.get("images") for row in records or []):
            raise ValueError("Do not select record images when photos are disabled.")
        settings = dict(layout=layout, include=include_me)
        settings.update({k: v for k, v in dict(third=third, route=route, me=me, mask=mask, width=width,
                                                partners=partners, photos=photos, cards=cards, records=records).items()
                         if v is not None})
    if (filtered or anonymize) and (media or photos):
        raise ValueError("Media requires the full edition.")
    for key, value in dict(title=title, subtitle=subtitle, summary=summary, note=note).items():
        if value is not None:
            if not isinstance(value, str) or len(value) > (160 if key == "title" else 360):
                raise ValueError(f"Invalid graphic {key}.")
            settings[key] = value
    options = _selection(language or "en", matches, focus, compare, through, scope, partners, recent,
                         filtered, anonymize, generations, expand, hide_addresses, compare_descendants, compare_ancestors,
                         exclude_in_laws=exclude_in_laws)
    options["graphic"] = settings
    tree, _ = _prepare_tree(paths, options, media, destination=output, encoding=encoding)
    tree["preset"].update(render=fmt, layout="standard", view="detailed", font="", width=100,
                          content="tree", compact=True, kinship_colors=True)
    data = _render_page(standalone_page(tree), fmt)
    if fmt == "JSON":
        write_page(output, data.decode("utf-8"))
    else:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(data)
    return output
