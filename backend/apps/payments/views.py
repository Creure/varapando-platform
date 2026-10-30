import json
import logging
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from uuid import UUID

from django.conf import settings
from django.db import transaction as db_transaction
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.wallet import services as wallet_services
from apps.wallet.models import Transaction
from core.permissions import IsCreator

from .lustify import (
    LustifyError,
    configured,
    create_payment_link,
    get_configuration,
    get_credentials,
    verify_webhook_signature,
)
from .models import CardCheckout, LustifyConfiguration, PayoutAccount

logger = logging.getLogger(__name__)


class IsPaymentAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and (user.is_superuser or user.role == "admin"))


class LustifyConfigurationSerializer(serializers.Serializer):
    api_key = serializers.CharField(required=False, allow_blank=True, write_only=True, trim_whitespace=False)
    webhook_secret = serializers.CharField(required=False, allow_blank=True, write_only=True, trim_whitespace=False)
    enabled = serializers.BooleanField(required=False)

    def validate_api_key(self, value):
        if value and not value.startswith(("sk_test_", "sk_live_")):
            raise serializers.ValidationError("La clave debe ser una clave test o live de Lustify.")
        if "\n" in value or "\r" in value:
            raise serializers.ValidationError("La clave debe estar en una sola línea.")
        return value

    def validate_webhook_secret(self, value):
        if "\n" in value or "\r" in value:
            raise serializers.ValidationError("El secreto debe estar en una sola línea.")
        return value


def lustify_configuration_status():
    configuration = get_configuration()
    api_key, webhook_secret = get_credentials()
    if api_key.startswith("sk_test_"):
        mode = "test"
    elif api_key.startswith("sk_live_"):
        mode = "live"
    else:
        mode = None
    return {
        "enabled": configuration.enabled if configuration else True,
        "configured": bool(api_key and webhook_secret),
        "api_key_configured": bool(api_key),
        "webhook_secret_configured": bool(webhook_secret),
        "mode": mode,
        "source": "admin" if configuration and (configuration.api_key_encrypted or configuration.webhook_secret_encrypted) else "environment",
        "updated_at": configuration.updated_at if configuration else None,
        "updated_by": configuration.updated_by.username if configuration and configuration.updated_by_id else None,
    }


class LustifyConfigurationView(APIView):
    permission_classes = [IsPaymentAdmin]

    def get(self, request):
        return Response(lustify_configuration_status())

    def put(self, request):
        serializer = LustifyConfigurationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        has_new_secret = bool(values.get("api_key") or values.get("webhook_secret"))
        if has_new_secret and not settings.FIELD_ENCRYPTION_KEY:
            return Response({"detail": "Configura FIELD_ENCRYPTION_KEY antes de guardar credenciales."}, status=503)

        configuration, _ = LustifyConfiguration.objects.get_or_create(pk=1)
        if values.get("api_key"):
            configuration.set_api_key(values["api_key"])
        if values.get("webhook_secret"):
            configuration.set_webhook_secret(values["webhook_secret"])
        if "enabled" in values:
            configuration.enabled = values["enabled"]
        configuration.updated_by = request.user
        configuration.save()
        return Response(lustify_configuration_status())


class CardCheckoutSerializer(serializers.Serializer):
    credits = serializers.IntegerField(min_value=1, max_value=1_000_000)


class CardCheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != "fan":
            return Response({"detail": "Solo las cuentas fan pueden comprar créditos."}, status=403)
        if not configured():
            return Response({"detail": "Los pagos con tarjeta no están configurados."}, status=503)

        serializer = CardCheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        credits = serializer.validated_data["credits"]
        try:
            amount_minor = int(
                (Decimal(settings.WALLET["CREDIT_BUY_USD"]) * credits * 100)
                .quantize(Decimal("1"), rounding=ROUND_HALF_UP)
            )
        except (InvalidOperation, TypeError, ValueError):
            return Response({"detail": "El precio de crédito no está configurado correctamente."}, status=503)
        if not 1 <= amount_minor <= 70_000:
            return Response({"detail": "El monto debe ser de hasta USD 700 por compra."}, status=400)

        checkout = CardCheckout.objects.create(
            user=request.user, credits=credits, amount_minor=amount_minor, currency="USD"
        )
        try:
            link_id, checkout_url = create_payment_link(checkout)
        except LustifyError as exc:
            logger.warning("Card checkout %s could not be created: %s", checkout.pk, exc)
            checkout.status = CardCheckout.Status.FAILED
            checkout.save(update_fields=["status"])
            return Response({"detail": "No se pudo iniciar el checkout. Inténtalo de nuevo."}, status=502)

        checkout.provider_link_id = link_id
        checkout.checkout_url = checkout_url
        checkout.save(update_fields=["provider_link_id", "checkout_url"])
        return Response({
            "id": str(checkout.pk),
            "credits": checkout.credits,
            "amount_minor": checkout.amount_minor,
            "currency": checkout.currency,
            "checkout_url": checkout.checkout_url,
            "status": checkout.status,
        }, status=status.HTTP_201_CREATED)


class CardCheckoutStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, checkout_id):
        checkout = CardCheckout.objects.filter(pk=checkout_id, user=request.user).first()
        if not checkout:
            return Response({"detail": "Checkout no encontrado."}, status=404)
        return Response({"id": str(checkout.pk), "status": checkout.status, "credits": checkout.credits})


class LustifyWebhookView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        signature = request.META.get("HTTP_X_WEBHOOK_SIGNATURE", "")
        previous_signature = request.META.get("HTTP_X_WEBHOOK_SIGNATURE_PREVIOUS", "")
        if not (verify_webhook_signature(request.body, signature)
                or verify_webhook_signature(request.body, previous_signature)):
            return HttpResponse(status=401)
        try:
            payload = json.loads(request.body)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return HttpResponse(status=400)

        if not isinstance(payload, dict):
            return HttpResponse(status=400)
        if payload.get("type") != "payment.succeeded":
            return HttpResponse(status=204)

        payment = payload.get("data")
        if isinstance(payment, dict) and isinstance(payment.get("transaction"), dict):
            payment = payment["transaction"]
        if not isinstance(payment, dict):
            return HttpResponse(status=400)
        metadata = payment.get("metadata")
        if not isinstance(metadata, dict):
            return HttpResponse(status=400)
        local_payment_id = metadata.get("local_payment_id")
        link_id = payment.get("link_id")
        amount_minor = payment.get("amount_minor")
        currency = payment.get("currency")
        if not isinstance(local_payment_id, str) or not isinstance(link_id, str):
            return HttpResponse(status=400)
        try:
            local_payment_id = UUID(local_payment_id)
        except (TypeError, ValueError, AttributeError):
            return HttpResponse(status=400)
        if not isinstance(amount_minor, int) or isinstance(amount_minor, bool):
            return HttpResponse(status=400)

        with db_transaction.atomic():
            checkout = CardCheckout.objects.select_for_update().filter(
                pk=local_payment_id, provider_link_id=link_id, status=CardCheckout.Status.PENDING
            ).first()
            if checkout is None:
                # Duplicate successful webhook deliveries are acknowledged without re-crediting.
                existing = CardCheckout.objects.filter(
                    pk=local_payment_id, provider_link_id=link_id, status=CardCheckout.Status.PAID
                ).exists()
                return HttpResponse(status=204 if existing else 400)
            if amount_minor != checkout.amount_minor or str(currency).upper() != checkout.currency:
                return HttpResponse(status=400)
            tx_reference = f"lustify:{checkout.pk}"
            wallet_tx = Transaction.objects.filter(reference=tx_reference).first()
            if wallet_tx is None:
                wallet_tx = wallet_services.credit_purchase(
                    checkout.user,
                    checkout.credits,
                    reference=tx_reference,
                    metadata={
                        "provider": "lustify",
                        "payment_id": str(checkout.pk),
                        "provider_link_id": link_id,
                        "amount_minor": amount_minor,
                        "currency": checkout.currency,
                    },
                )
            checkout.credited_transaction = wallet_tx
            checkout.status = CardCheckout.Status.PAID
            checkout.paid_at = timezone.now()
            checkout.save(update_fields=["credited_transaction", "status", "paid_at"])
        return HttpResponse(status=204)


class PayoutSerializer(serializers.Serializer):
    holder_name = serializers.CharField(max_length=80)
    bank_name = serializers.CharField(max_length=60)
    account_number = serializers.RegexField(r"^\d{6,24}$", write_only=True,
                                            error_messages={"invalid": "Solo dígitos, entre 6 y 24."})


def _out(acc):
    return {"holder_name": acc.holder_name, "bank_name": acc.bank_name, "account_masked": acc.masked}


class PayoutAccountView(APIView):
    permission_classes = [IsCreator]

    def get(self, request):
        acc = PayoutAccount.objects.filter(user=request.user).first()
        return Response(_out(acc) if acc else None)

    def put(self, request):
        s = PayoutSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        acc, _ = PayoutAccount.objects.get_or_create(
            user=request.user, defaults={"holder_name": "", "bank_name": "", "account_encrypted": ""})
        acc.holder_name = s.validated_data["holder_name"]
        acc.bank_name = s.validated_data["bank_name"]
        acc.set_account_number(s.validated_data["account_number"])
        acc.save()
        return Response(_out(acc))
