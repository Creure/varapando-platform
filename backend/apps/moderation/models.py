from django.conf import settings
from django.db import models


class Report(models.Model):
    class Status(models.TextChoices):
        OPEN = "open", "Abierto"
        REVIEWED = "reviewed", "Revisado"
        ACTIONED = "actioned", "Acción tomada"

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reports")
    video = models.ForeignKey("content.Video", null=True, blank=True, on_delete=models.CASCADE)
    creator = models.ForeignKey("creators.CreatorProfile", null=True, blank=True, on_delete=models.CASCADE)
    reason = models.CharField(max_length=40)
    details = models.TextField(blank=True, max_length=1000)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)
