"""Offline JavaScript runtime shared by data queries and map exports."""

from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
import sys

from ._viewer import BASE, read_sources

SCRIPTS = BASE / "scripts"
VENDOR = SCRIPTS / "vendor"
MODULES = ("language_es", "language_ca", "language_ru", "language_el", "language", "gedcom_ansel", "gedcom_merge",
           "gedcom", "gedcom_matches", "tree_search", "kinship_es_ca", "kinship_ru", "kinship_el",
           "tree_kinship", "map_places", "map_atlas", "map_core", "lineage", "tree_navigation", "tree_selection", "tree_batch", "map_batch")

# MiniRacer has no DOM. The atlas decodes short UTF-8 strings. The PDF library
# accepts raw font bytes, so the browser's base64 helpers are never needed.
_WEB = """
class TextDecoder {
  decode(bytes) { return decodeURIComponent(escape(String.fromCharCode(...bytes))); }
}
class TextEncoder {
  encode(text) { return Uint8Array.from(unescape(encodeURIComponent(text)), c => c.charCodeAt(0)); }
}
function atob() { throw Error('Expected binary data'); }
function btoa() { throw Error('Expected binary data'); }
function binaryString(bytes) {
  let value = '';
  for (let i=0; i<bytes.length; i+=8192) value += String.fromCharCode(...bytes.subarray(i,i+8192));
  return value;
}
"""


def _paths(source):
    paths = [Path(source)] if isinstance(source, (str, Path)) else list(map(Path, source))
    if not paths:
        raise ValueError("Provide at least one GEDCOM file.")
    return paths


def _js_error(exc):
    # Never echo V8 source excerpts, which can contain personal records.
    return ValueError(str(exc).splitlines()[0].split("Error: ")[-1])


@lru_cache(maxsize=1)
def _bundle():
    return "\n".join([_WEB, *((SCRIPTS / (module + ".js")).read_text(encoding="utf-8") for module in MODULES)])


_V8_READY = False


@contextmanager
def _engine():
    global _V8_READY
    if not _V8_READY:
        if sys.platform == "darwin":
            from py_mini_racer import init_mini_racer
            from py_mini_racer._dll import DEFAULT_V8_FLAGS
            init_mini_racer(flags=(*DEFAULT_V8_FLAGS, "--stack-size=448"), ignore_duplicate_init=True)
        _V8_READY = True
    from py_mini_racer import MiniRacer, JSEvalException
    with MiniRacer() as engine:
        try:
            engine.eval(_bundle())
            yield engine
        except JSEvalException as exc:
            raise _js_error(exc) from None


def _inputs(paths, encoding, engine):
    from py_mini_racer import JSEvalException

    def decode_ansel(text):
        try:
            return engine.call("decodeAnsel", text)
        except JSEvalException as exc:
            raise _js_error(exc) from None

    return read_sources(paths, encoding, decode_ansel)


LANGUAGES = ("en", "es", "ca", "ru", "el")
LINES = ("chrY", "chrMT", "chrY-chrMT")
DIRECTIONS = ("ancestors", "descendants")
COMPARE_DESCENDANTS = ("none", "children", "all")
BRANCHES = ("branch", "blood-branch", "direct", *("direct-" + str(i) for i in range(1, 6)), *DIRECTIONS, *LINES)
COMPARISONS = ("all-paths", "nearest", "shared-direct", *("shared-direct-" + str(i) for i in range(1, 6)))


def _pair(values):
    return isinstance(values, (tuple, list)) and len(values) == 2 and all(isinstance(v, str) and v for v in values)


def _selection(language, matches, focus, compare, through, scope, partners, recent,
               filtered=False, anonymize=False, generations=None, expand=(), hide_addresses=False,
               compare_descendants=None, compare_ancestors=False, exclude_in_laws=False):
    if language not in LANGUAGES:
        raise ValueError("Language must be en, es, ca, ru or el.")
    if matches == "none":
        matches = ()
    if matches != "all" and (not isinstance(matches, (list, tuple)) or not all(map(_pair, matches))):
        raise ValueError("Use 'all', 'none' or a list of match pairs such as [('1:I1', '2:I8')].")
    if filtered and anonymize:
        raise ValueError("Choose one privacy mode.")
    if (filtered or anonymize) and (matches or recent or scope in LINES):
        raise ValueError("Manual matches, recent events and chromosome tracing require a full tree.")
    if compare is not None:
        if not _pair(compare) or focus or (scope and scope not in COMPARISONS):
            raise ValueError("Compare two people with a comparison scope.")
        if through and scope:
            raise ValueError("Choose either a shared ancestor or a comparison scope.")
    elif through or (scope and scope not in (BRANCHES if focus else ('full',))):
        raise ValueError("Use focus with a branch or lineage, or compare two people.")
    if type(exclude_in_laws) is not bool or (exclude_in_laws and (not focus or scope in LINES or scope in DIRECTIONS)):
        raise ValueError("Use exclude_in_laws with a focused branch or direct line.")
    if type(compare_ancestors) is not bool or (compare_ancestors and not compare):
        raise ValueError("Use compare_ancestors=True with a comparison.")
    if compare_descendants is not None:
        if not compare or not _pair(compare_descendants) or any(v not in COMPARE_DESCENDANTS for v in compare_descendants):
            raise ValueError("Use compare_descendants with a comparison and two choices of none, children or all.")
        if all(v == "none" for v in compare_descendants):
            compare_descendants = None
    if recent and (compare or scope in LINES or scope in DIRECTIONS or (scope or "").startswith("direct-")):
        raise ValueError("Recent only applies to full trees, branches and direct lines.")
    if isinstance(expand, str):
        expand = [expand]
    if not isinstance(expand, (list, tuple)) or not all(isinstance(v, str) and v for v in expand):
        raise ValueError("Use a name, ID or list of people to expand.")
    if scope not in DIRECTIONS and (generations is not None or expand):
        raise ValueError("Choose ancestors or descendants to use generations or expand.")
    if generations is not None and generations != "all" and (type(generations) is not int or generations < 1):
        raise ValueError("Use a positive number of generations or 'all'.")
    return dict(language=language, matches=matches, focus=focus, compare=compare, through=through,
                compare_descendants=compare_descendants, compare_ancestors=compare_ancestors,
                generations=generations, expand=expand, hide_addresses=hide_addresses,
                scope=scope, partners=partners, recent=recent, exclude_in_laws=exclude_in_laws,
                filtered=filtered, anonymize=anonymize)
