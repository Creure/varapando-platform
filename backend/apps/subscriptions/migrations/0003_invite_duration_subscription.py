import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("subscriptions", "0002_subscriptioninvite_subscriptionaccessrequest"),
    ]

    operations = [
        migrations.AddField(
            model_name="subscriptioninvite",
            name="duration_days",
            field=models.PositiveSmallIntegerField(default=30),
        ),
        migrations.AddField(
            model_name="subscriptioninvite",
            name="subscription",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="source_invites", to="subscriptions.subscription"),
        ),
    ]
