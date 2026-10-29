from django.db import migrations


def demote_unprofiled_creator_accounts(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    User.objects.filter(
        role="creator",
        creator_profile__isnull=True,
        is_superuser=False,
    ).update(role="fan")


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
        ("creators", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(demote_unprofiled_creator_accounts, migrations.RunPython.noop),
    ]
