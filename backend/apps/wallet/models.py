import uuid

from django.conf import settings
from django.db import models
from core.crypto import decrypt, encrypt


class Account(models.Model):
    class Kind(models.TextChoices):
        USER = "user", "Usuario"
        PLATFORM_REVENUE = "platform_revenue", "Ingresos de la plataforma"
        PLATFORM_FLOAT = "platform_float", "Créditos emitidos"

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="wallet_account"
    )
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.USER)

    def __str__(self):
        return self.owner.username if self.owner_id else self.kind


class Transaction(models.Model):
    class Kind(models.TextChoices):
        PURCHASE = "purchase", "Compra de créditos"
        SUBSCRIPTION = "subscription", "Suscripción"
        VIDEO_PURCHASE = "video_purchase", "Compra de video"
        PHOTO_PURCHASE = "photo_purchase", "Compra de foto"
        ALBUM_PURCHASE = "album_purchase", "Compra de álbum"
        TIP = "tip", "Propina"
        PAYOUT = "payout", "Retiro"
        ADJUSTMENT = "adjustment", "Ajuste"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    reference = models.CharField(max_length=100, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Entry(models.Model):
    """Asiento inmutable: positivo = acredita la cuenta, negativo = la debita. Cada Transaction suma 0."""

    transaction = models.ForeignKey(Transaction, on_delete=models.PROTECT, related_name="entries")
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="entries")
    amount = models.BigIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["account", "-created_at"])]

    def save(self, *args, **kwargs):
        if self.pk:
            raise RuntimeError("Los asientos del ledger no se pueden modificar.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise RuntimeError("Los asientos del ledger no se pueden borrar.")


class PlatformBankDetails(models.Model):
    """Datos bancarios de la plataforma, mostrados a usuarios autenticados."""

    bank_name = models.CharField(max_length=80)
    holder_name = models.CharField(max_length=120)
    account_type = models.CharField(max_length=40, blank=True)
    account_encrypted = models.TextField()
    instructions = models.CharField(max_length=300, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def set_account_number(self, value: str):
        self.account_encrypted = encrypt(value.strip())

    @property
    def account_number(self) -> str:
        return decrypt(self.account_encrypted)


class RechargeRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pendiente"
        APPROVED = "approved", "Aprobada"
        REJECTED = "rejected", "Rechazada"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="recharge_requests")
    credits = models.PositiveIntegerField()
    receipt = models.ImageField(upload_to="recharge-receipts/%Y/%m/")
    transfer_reference = models.CharField(max_length=100, blank=True)
    note = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="recharge_requests_reviewed")
    review_note = models.CharField(max_length=300, blank=True)
    transaction = models.OneToOneField(Transaction, null=True, blank=True, on_delete=models.PROTECT, related_name="recharge_request")
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
