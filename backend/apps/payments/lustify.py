import hashlib
import hmac
import json
import logging
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from django.conf import settings
from .models import LustifyConfiguration

logger = logging.getLogger(__name__)


class LustifyError(Exception):
    def __init__(self, message: str, *, public_detail: str | None = None):
        super().__init__(message)
        self.public_detail = public_detail or message


def configured() -> bool:
    api_key, webhook_secret = get_credentials()
    return bool(api_key and webhook_secret)


def get_configuration():
    return LustifyConfiguration.objects.filter(pk=1).first()


def get_credentials() -> tuple[str, str]:
    configuration = get_configuration()
    environment_api_key = settings.LUSTIFY_API_KEY
    environment_webhook_secret = settings.LUSTIFY_WEBHOOK_SECRET
    if configuration and not configuration.enabled:
        if not (environment_api_key or environment_webhook_secret):
            return "", ""

    api_key = environment_api_key
    webhook_secret = environment_webhook_secret
    if configuration:
        api_key = api_key or configuration.get_api_key()
        webhook_secret = webhook_secret or configuration.get_webhook_secret()
    return api_key, webhook_secret


def create_payment_link(checkout):
    api_key, _ = get_credentials()
    payload = {
        "amount_minor": checkout.amount_minor,
        "currency": checkout.currency,
        "title": "VaRapando credits",
        "description": f"Purchase of {checkout.credits} VaRapando credits",
        # Lustify requires a public still image to create a hosted payment link.
        "media_url": settings.LUSTIFY_MEDIA_URL,
        "media_transform": "none",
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
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "VaRapando/1.0 (+https://varapando.xyz)",
            "Idempotency-Key": str(checkout.pk),
        },
    )
    try:
        with urlopen(request, timeout=20) as response:
            result = json.loads(response.read())
    except HTTPError as exc:
        # Log the provider response; only a whitelisted validation message reaches the client.
        detail = exc.read(1000).decode("utf-8", errors="replace")
        logger.warning("Lustify link creation failed (HTTP %s): %s", exc.code, detail[:1000])
        public_detail = f"Lustify respondió HTTP {exc.code}."
        try:
            error_data = json.loads(detail)
        except (json.JSONDecodeError, TypeError):
            error_data = None
        if isinstance(error_data, dict):
            # Only surface known validation text fields, never echo arbitrary response data.
            for key in ("detail", "message", "error"):
                value = error_data.get(key)
                if isinstance(value, str) and value.strip():
                    public_detail += f" {value.strip()[:300]}"
                    break
                if key == "error" and isinstance(value, dict):
                    parts = [
                        value[field].strip()[:160]
                        for field in ("message", "detail", "code", "type")
                        if isinstance(value.get(field), str) and value[field].strip()
                    ]
                    if parts:
                        public_detail += " " + ": ".join(parts[:2])
                        break
        raise LustifyError(f"Lustify returned HTTP {exc.code}.", public_detail=public_detail) from exc
    except (URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise LustifyError("Could not create the hosted payment link.") from exc

    if not isinstance(result, dict):
        logger.warning("Lustify returned a non-object payment-link response.")
        raise LustifyError("Lustify returned an invalid payment response.")
    link_id = result.get("id")
    checkout_url = result.get("url")
    parsed_url = urlparse(checkout_url or "")
    if not link_id or parsed_url.scheme != "https" or not parsed_url.hostname:
        logger.warning(
            "Lustify returned an invalid payment link (id_present=%s, scheme=%s, host_present=%s).",
            bool(link_id), parsed_url.scheme or "missing", bool(parsed_url.hostname),
        )
        raise LustifyError("Lustify returned an invalid payment link.")
    return str(link_id), checkout_url


def verify_webhook_signature(raw_body: bytes, signature: str, secret: str | None = None) -> bool:
    if secret is None:
        _, secret = get_credentials()
    if not secret or not signature.startswith("sha256="):
        return False
    supplied = signature.removeprefix("sha256=").strip().lower()
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, supplied)
