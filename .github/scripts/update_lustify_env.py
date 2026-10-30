#!/usr/bin/env python3
"""Update payment credentials and domain settings in the VPS .env via stdin JSON."""

import json
import re
import sys
from pathlib import Path


path = Path(".env")
if not path.is_file():
    raise SystemExit("Production .env is missing")

values = json.load(sys.stdin)
lines = path.read_text().splitlines()
domain = values.get("DOMAIN", "").strip().lower()
if domain:
    if not re.fullmatch(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", domain):
        raise SystemExit("Invalid VPS_DOMAIN")
    www_domain = f"www.{domain}"
    values.update({
        "DOMAIN": domain,
        "ALLOWED_HOSTS": f"{domain},{www_domain}",
        "CSRF_TRUSTED_ORIGINS": f"https://{domain},https://{www_domain}",
        "CORS_ORIGINS": f"https://{domain},https://{www_domain}",
    })

for name in ("LUSTIFY_API_KEY", "LUSTIFY_WEBHOOK_SECRET", "DOMAIN", "ALLOWED_HOSTS", "CSRF_TRUSTED_ORIGINS", "CORS_ORIGINS"):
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
