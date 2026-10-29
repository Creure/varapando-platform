from django.conf import settings
from django.db import models
from django.db.models import Q
import secrets


def generate_invite_token():
    return secrets.token_urlsafe(32)


class Subscription(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Activa"
        CANCELLED = "cancelled", "Cancelada"

    fan = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions")
    tier = models.ForeignKey("creators.SubscriptionTier", on_delete=models.PROTECT, related_name="subscriptions")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    started_at = models.DateTimeField(auto_now_add=True)
    current_period_end = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["fan", "tier"], condition=Q(status="active"), name="one_active_sub_per_tier")
        ]


class SubscriptionInvite(models.Model):
    creator = models.ForeignKey("creators.CreatorProfile", on_delete=models.CASCADE, related_name="subscription_invites")
    tier = models.ForeignKey("creators.SubscriptionTier", on_delete=models.PROTECT, related_name="invites")
    duration_days = models.PositiveSmallIntegerField(default=30)
    token = models.CharField(max_length=64, unique=True, default=generate_invite_token)
    created_at = models.DateTimeField(auto_now_add=True)
    used_at = models.DateTimeField(null=True, blank=True)
    used_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="subscription_invites_used")
    subscription = models.ForeignKey("Subscription", null=True, blank=True, on_delete=models.SET_NULL, related_name="source_invites")


class SubscriptionAccessRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pendiente"
        APPROVED = "approved", "Aprobada"
        REJECTED = "rejected", "Rechazada"

    invite = models.OneToOneField(SubscriptionInvite, on_delete=models.CASCADE, related_name="access_request")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscription_access_requests")
    transfer_reference = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    subscription = models.ForeignKey(Subscription, null=True, blank=True, on_delete=models.SET_NULL, related_name="access_requests")
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)
