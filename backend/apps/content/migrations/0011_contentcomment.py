import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0010_photopost_view_count_contentview"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="ContentComment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("text", models.TextField(max_length=1000)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("author", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="content_comments", to=settings.AUTH_USER_MODEL)),
                ("photo", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="comments", to="content.photopost")),
                ("video", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="comments", to="content.video")),
            ],
            options={
                "ordering": ["created_at"],
                "constraints": [models.CheckConstraint(condition=models.Q(models.Q(("photo__isnull", False), ("video__isnull", True)), models.Q(("photo__isnull", True), ("video__isnull", False)), _connector="OR"), name="comment_has_one_media")],
            },
        ),
    ]
