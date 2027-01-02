"""Require the visual replay result for the renderer being released."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

RECEIPT = ".github/world-visual-receipt.json"
SUITE = "world-opening-467"
SIZE = 467
COHORT = "5dd0a8117b94836d0721104805784ede65fdd11df27c4385f3feffdd73fc9f38"
# Live renderer before this check was introduced. Later renderers carry their receipt.
INITIAL_RENDERER = "630f09cf508423c23918f9198d55d4aaa843f3979b2bc6711d1e7baafed0cc83"

# Includes the camera inputs, both detailed renderers, and the regional fallback.
RENDER_FILE = re.compile(
    r"^(?:(?:air|clouds|globe|city-[^/]+|local-city|open-cities|live-(?:city|landmarks)"
    r"|landmark-[^/]+|camera-transfer|measured-views|drawn-ground|ground(?:-painter)?"
    r"|(?:planet|palace|round|water|terrain|tree|relief)(?:-[^/]+)?|trees|light"
    r"|festival-fireworks|live-traffic|traffic|vehicles|country-round|branch-forms"
    r"|fold-light|light-room|light-reel|opening-light|vector-tiles|outline-format)\.(?:js|css)$"
    r"|data/(?:city-views\.json|place-views\.json|open-cities\.json|top-landmarks\.json"
    r"|ground\.json|ground/|land/|landmarks/|terrain-.*\.bin)"
    r"|vendor/(?:three|arcgis))"
)


def fingerprint(ref):
    listing = subprocess.check_output(["git", "ls-tree", "-rz", ref])
    entries = [row for row in listing.split(b"\0") if row
               and RENDER_FILE.match(row.split(b"\t", 1)[1].decode())]
    if not entries:
        raise ValueError("No renderer files were found in the release revision")
    return hashlib.sha256(b"\0".join(entries)).hexdigest()


def read_receipt(build):
    try:
        data = subprocess.check_output(["git", "show", f"{build}:{RECEIPT}"],
                                       stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError as error:
        raise ValueError("Renderer changed. A full visual replay receipt is required") from error
    return json.loads(data)


def passing_receipt(renderer):
    return {"suite": SUITE, "cases": SIZE, "cohort": COHORT, "blocking": 0, "renderer": renderer}


def verify(deploy):
    current = fingerprint(deploy)
    if current == INITIAL_RENDERER:
        print("Renderer matches the live baseline from before the replay check.")
        return
    receipt = read_receipt(deploy)
    if receipt != passing_receipt(current):
        raise ValueError("Renderer changed without a passing full visual replay receipt for this revision")
    print(f"Visual replay verified for the released renderer ({SIZE} cases).")


def make_receipt(build, capture_report, manifest):
    result = json.loads(capture_report.read_text())
    inputs = json.loads(manifest.read_text())
    if inputs.get("candidate") != subprocess.check_output(
            ["git", "rev-parse", build], text=True).strip():
        raise ValueError("Capture manifest is for a different commit")
    counts = result["counts"]
    if (result["mode"] != "opening" or result.get("cohort") != COHORT
            or sum(counts.values()) != SIZE
            or result["blocking"] or counts.get("missing") or counts.get("error")):
        raise ValueError("The release receipt requires a passing replay of the fixed 467-place cohort")
    return passing_receipt(fingerprint(build))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    check = sub.add_parser("verify")
    check.add_argument("build")
    create = sub.add_parser("receipt")
    create.add_argument("build")
    create.add_argument("capture_report", type=Path)
    create.add_argument("capture_manifest", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "verify":
            verify(args.build)
        else:
            print(json.dumps(make_receipt(args.build, args.capture_report, args.capture_manifest), indent=2))
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Visual release check failed: {error}\n")


if __name__ == "__main__":
    main()
