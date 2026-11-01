from django.contrib.auth.models import AbstractUser
from django.conf import settings
from django.db import models


class LoginFailure(models.Model):
    key = models.CharField(max_length=64, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)


class LoginHistory(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="login_history")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class User(AbstractUser):
    class Role(models.TextChoices):
        FAN = "fan", "Fan"
        CREATOR = "creator", "Creadora"
        ADMIN = "admin", "Admin"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.FAN)
    promotions_enabled = models.BooleanField(default=False)
    birth_date = models.DateField(null=True, blank=True)
    profile_image = models.ImageField(upload_to="profile-avatars/", blank=True)
    # Fase 2: se marca cuando un proveedor de verificación confirma edad/identidad.
    is_age_verified = models.BooleanField(default=False)
