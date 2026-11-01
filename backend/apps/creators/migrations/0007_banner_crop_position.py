from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("creators", "0006_subscriptiontier_duration_days"),
    ]

    operations = [
        migrations.AddField(
            model_name="creatorprofile",
            name="banner_position_x",
            field=models.PositiveSmallIntegerField(default=50),
        ),
        migrations.AddField(
            model_name="creatorprofile",
            name="banner_position_y",
            field=models.PositiveSmallIntegerField(default=35),
        ),
    ]
