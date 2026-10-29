from django.conf import settings
from django.db import models

from core.crypto import decrypt, encrypt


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
