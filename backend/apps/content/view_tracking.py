import hashlib
import hmac
import uuid

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F

from apps.creators.models import CreatorProfile

from .models import ContentView, PhotoPost, Video


COUNTERS = {
    ContentView.ContentType.PROFILE: CreatorProfile,
    ContentView.ContentType.VIDEO: Video,
    ContentView.ContentType.PHOTO: PhotoPost,
}


def record_content_view(content_type, content, user, viewer_id=""):
    authenticated = bool(user and user.is_authenticated)
    if authenticated and (user.is_superuser or user.role == "admin"):
        return False
    if authenticated:
        if content.owner_user.pk == user.pk:
            return False
        identity = f"user:{user.pk}"
    else:
        try:
            identity = f"browser:{uuid.UUID(viewer_id)}"
        except (ValueError, AttributeError, TypeError):
            return False

    viewer_hash = hmac.new(
        settings.SECRET_KEY.encode("utf-8"), identity.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    try:
        with transaction.atomic():
            ContentView.objects.create(
                content_type=content_type,
                object_id=content.pk,
                viewer_hash=viewer_hash,
            )
    except IntegrityError:
        return False

    COUNTERS[content_type].objects.filter(pk=content.pk).update(view_count=F("view_count") + 1)
    return True
