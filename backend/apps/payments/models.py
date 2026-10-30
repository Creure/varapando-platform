from django.conf import settings
from django.db import models
import uuid

from core.crypto import decrypt, encrypt
from apps.wallet.models import Transaction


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
