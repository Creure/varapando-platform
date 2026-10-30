import hashlib
import hmac
import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from django.conf import settings


class LustifyError(Exception):
    pass


def configured() -> bool:
    return bool(settings.LUSTIFY_API_KEY and settings.LUSTIFY_WEBHOOK_SECRET)


def create_payment_link(checkout):
    payload = {
        "amount_minor": checkout.amount_minor,
        "currency": checkout.currency,
        "title": "VaRapando credits",
        "description": f"Purchase of {checkout.credits} VaRapando credits",
        "metadata": {
            "local_payment_id": str(checkout.pk),
            "user_id": str(checkout.user_id),
            "credits": checkout.credits,
        },
    }
    body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    request = Request(
        f"{settings.LUSTIFY_API_BASE_URL.rstrip('/')}/v1/links",
        data=body,
        method="POST",
        headers={
            "Authorization": f"Bearer {settings.LUSTIFY_API_KEY}",
            "Content-Type": "application/json",
            "Idempotency-Key": str(checkout.pk),
        },
    )
    try:
        with urlopen(request, timeout=20) as response:
            result = json.loads(response.read())
    except HTTPError as exc:
        raise LustifyError(f"Lustify returned HTTP {exc.code}.") from exc
    except (URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise LustifyError("Could not create the hosted payment link.") from exc

    if not isinstance(result, dict):
        raise LustifyError("Lustify returned an invalid payment response.")
    link_id = result.get("id")
    checkout_url = result.get("url")
    parsed_url = urlparse(checkout_url or "")
    if not link_id or parsed_url.scheme != "https" or not parsed_url.hostname:
        raise LustifyError("Lustify returned an invalid payment link.")
    return str(link_id), checkout_url


def verify_webhook_signature(raw_body: bytes, signature: str, secret: str | None = None) -> bool:
    secret = settings.LUSTIFY_WEBHOOK_SECRET if secret is None else secret
    if not secret or not signature.startswith("sha256="):
        return False
    supplied = signature.removeprefix("sha256=").strip().lower()
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, supplied)
