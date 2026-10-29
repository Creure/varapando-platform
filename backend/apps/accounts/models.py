from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        FAN = "fan", "Fan"
        CREATOR = "creator", "Creadora"
        ADMIN = "admin", "Admin"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.FAN)
    birth_date = models.DateField(null=True, blank=True)
    profile_image = models.ImageField(upload_to="profile-avatars/", blank=True)
    # Fase 2: se marca cuando un proveedor de verificación confirma edad/identidad.
    is_age_verified = models.BooleanField(default=False)
