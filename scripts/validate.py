"""Check GEDCOM files using the same parser as the offline viewer."""

import argparse
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "examples" / "demo.ged"
sys.path.insert(0, str(ROOT))
from genealib._viewer import add_encoding_argument, read_tree


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    local = ROOT / "family.ged"
    parser.add_argument("files", nargs="*", type=Path, default=[local if local.exists() else DEMO])
    add_encoding_argument(parser)
    args = parser.parse_args()
    try:
        tree = read_tree(args.files, strict=True, encoding=args.encoding, counts_only=True)
    except (ValueError, OSError, RuntimeError) as error:
        sys.exit(f"Validation failed. {error}")
    print(f"Validated {tree['people']} people and {tree['families']} family groups.")
