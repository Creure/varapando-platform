#!/usr/bin/env python3
"""Update Lustify credentials in the VPS .env from JSON received on stdin."""

import json
import sys
from pathlib import Path


path = Path(".env")
if not path.is_file():
    raise SystemExit("Production .env is missing")

values = json.load(sys.stdin)
lines = path.read_text().splitlines()
for name in ("LUSTIFY_API_KEY", "LUSTIFY_WEBHOOK_SECRET"):
    value = values.get(name, "")
    if not value:
        continue
    if "\n" in value or "\r" in value:
        raise SystemExit(f"Invalid multiline value for {name}")
    prefix = f"{name}="
    matches = [index for index, line in enumerate(lines) if line.startswith(prefix)]
    if len(matches) > 1:
        raise SystemExit(f"Duplicate {name} entries in .env")
    if matches:
        lines[matches[0]] = f"{prefix}{value}"
    else:
        lines.append(f"{prefix}{value}")

path.write_text("\n".join(lines) + "\n")
path.chmod(0o600)
