import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("payments", "0002_cardcheckout"),
    ]

    operations = [
        migrations.CreateModel(
            name="LustifyConfiguration",
            fields=[
                ("id", models.PositiveSmallIntegerField(default=1, editable=False, primary_key=True, serialize=False)),
                ("api_key_encrypted", models.TextField(blank=True)),
                ("webhook_secret_encrypted", models.TextField(blank=True)),
                ("enabled", models.BooleanField(default=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("updated_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="lustify_configs_updated", to=settings.AUTH_USER_MODEL)),
            ],
        ),
    ]
