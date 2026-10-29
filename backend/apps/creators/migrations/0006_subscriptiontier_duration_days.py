from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("creators", "0005_creatorprofile_booking_enabled_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="subscriptiontier",
            name="duration_days",
            field=models.PositiveSmallIntegerField(default=30),
        ),
    ]
