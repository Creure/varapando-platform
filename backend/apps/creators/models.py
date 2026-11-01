from django.conf import settings
from django.db import models

from .validators import validate_theme


def default_theme():
    return {
        "background": "#0E1F26",
        "surface": "#16313B",
        "text": "#E9F2EF",
        "accent": "#FF5C8A",
        "layout": "classic",
        "font": "display",
    }


class CreatorProfile(models.Model):
    class VideoAccess(models.TextChoices):
        PUBLIC = "public", "Público"
        SUBSCRIBERS = "subscribers", "Solo suscriptores"
        PAY_PER_VIEW = "pay_per_view", "Pago por video"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="creator_profile")
    handle = models.SlugField(max_length=30, unique=True)
    display_name = models.CharField(max_length=60)
    bio = models.TextField(blank=True, max_length=500)
    avatar = models.ImageField(upload_to="avatars/", blank=True)
    banner = models.ImageField(upload_to="banners/", blank=True)
    banner_position_x = models.PositiveSmallIntegerField(default=50)
    banner_position_y = models.PositiveSmallIntegerField(default=35)
    theme = models.JSONField(default=default_theme, validators=[validate_theme])
    default_video_visibility = models.CharField(max_length=12, choices=VideoAccess.choices, default=VideoAccess.SUBSCRIBERS)
    default_video_price_credits = models.PositiveIntegerField(default=100)
    invite_payment_instructions = models.TextField(blank=True, max_length=1000)
    is_verified = models.BooleanField(default=False)  # fase 2: KYC aprobado
    view_count = models.PositiveIntegerField(default=0)
    booking_enabled = models.BooleanField(default=False)
    booking_whatsapp = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def owner_user(self):
        return self.user

    def __str__(self):
        return f"@{self.handle}"


class SubscriptionTier(models.Model):
    creator = models.ForeignKey(CreatorProfile, on_delete=models.CASCADE, related_name="tiers")
    name = models.CharField(max_length=40)
    description = models.CharField(max_length=200, blank=True)
    price_credits = models.PositiveIntegerField()
    duration_days = models.PositiveSmallIntegerField(default=30)
    is_active = models.BooleanField(default=True)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["position", "price_credits"]

    @property
    def owner_user(self):
        return self.creator.user

    def __str__(self):
        return f"{self.creator.handle} · {self.name}"


class CreatorAppointment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pendiente"
        CONFIRMED = "confirmed", "Confirmada"
        CANCELLED = "cancelled", "Cancelada"

    creator = models.ForeignKey(CreatorProfile, on_delete=models.CASCADE, related_name="appointments")
    fan = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="creator_appointments")
    starts_at = models.DateTimeField()
    note = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at"]
        constraints = [models.UniqueConstraint(fields=["creator", "starts_at"], condition=models.Q(status__in=["pending", "confirmed"]), name="unique_active_creator_appointment_slot")]
        indexes = [models.Index(fields=["creator", "starts_at"]), models.Index(fields=["fan", "starts_at"])]
