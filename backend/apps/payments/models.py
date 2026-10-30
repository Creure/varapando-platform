from django.conf import settings
from django.db import models
import uuid

from core.crypto import decrypt, encrypt
from apps.wallet.models import Transaction


class LustifyConfiguration(models.Model):
    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    api_key_encrypted = models.TextField(blank=True)
    webhook_secret_encrypted = models.TextField(blank=True)
    enabled = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="lustify_configs_updated"
    )
    updated_at = models.DateTimeField(auto_now=True)

    def set_api_key(self, value: str):
        self.api_key_encrypted = encrypt(value)

    def get_api_key(self) -> str:
        return decrypt(self.api_key_encrypted) if self.api_key_encrypted else ""

    def set_webhook_secret(self, value: str):
        self.webhook_secret_encrypted = encrypt(value)

    def get_webhook_secret(self) -> str:
        return decrypt(self.webhook_secret_encrypted) if self.webhook_secret_encrypted else ""

    def __str__(self):
        return "Lustify payment configuration"


class CardCheckout(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pendiente"
        PAID = "paid", "Pagada"
        FAILED = "failed", "Fallida"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="card_checkouts")
    credits = models.PositiveIntegerField()
    amount_minor = models.PositiveIntegerField()
    currency = models.CharField(max_length=3, default="USD")
    provider_link_id = models.CharField(max_length=100, unique=True, null=True, blank=True)
    checkout_url = models.URLField(max_length=2048, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    credited_transaction = models.OneToOneField(
        Transaction, null=True, blank=True, on_delete=models.PROTECT, related_name="card_checkout"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class PayoutAccount(models.Model):
    """Cuenta donde la creadora recibe sus retiros. Privada: nunca se expone públicamente."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="payout_account")
    holder_name = models.CharField(max_length=80)
    bank_name = models.CharField(max_length=60)
    account_encrypted = models.TextField()
    updated_at = models.DateTimeField(auto_now=True)

    def set_account_number(self, value: str):
        self.account_encrypted = encrypt(value)

    @property
    def account_number(self) -> str:
        return decrypt(self.account_encrypted)

    @property
    def masked(self) -> str:
        return "•••• " + self.account_number[-4:]
