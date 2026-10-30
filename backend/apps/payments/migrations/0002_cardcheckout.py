import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("payments", "0001_initial"),
        ("wallet", "0005_alter_transaction_kind"),
    ]

    operations = [
        migrations.CreateModel(
            name="CardCheckout",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("credits", models.PositiveIntegerField()),
                ("amount_minor", models.PositiveIntegerField()),
                ("currency", models.CharField(default="USD", max_length=3)),
                ("provider_link_id", models.CharField(blank=True, max_length=100, null=True, unique=True)),
                ("checkout_url", models.URLField(blank=True, max_length=2048)),
                ("status", models.CharField(choices=[("pending", "Pendiente"), ("paid", "Pagada"), ("failed", "Fallida")], default="pending", max_length=10)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("paid_at", models.DateTimeField(blank=True, null=True)),
                ("credited_transaction", models.OneToOneField(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="card_checkout", to="wallet.transaction")),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="card_checkouts", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
