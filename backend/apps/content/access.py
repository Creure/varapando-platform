from apps.subscriptions.services import is_subscribed
from .models import Album, AlbumPurchase, VideoPurchase


def can_view(user, video) -> bool:
    authenticated = bool(user and user.is_authenticated)
    if authenticated and (user.is_superuser or user.role == "admin"):
        return True
    owner = authenticated and video.creator.user_id == user.id
    if hasattr(video, "is_published") and not video.is_published:
        return owner
    if owner:
        return True
    if isinstance(video, Album):
        if video.visibility == "public":
            return True
        if not authenticated:
            return False
        if video.visibility == "pay_per_view":
            return AlbumPurchase.objects.filter(user=user, album=video).exists()
        return is_subscribed(user, video.creator)
    album = getattr(video, "album", None)
    if album:
        if not album.is_published:
            return False
        if album.visibility == "public":
            return True
        if not authenticated:
            return False
        if album.visibility == "pay_per_view":
            return AlbumPurchase.objects.filter(user=user, album=album).exists()
        return is_subscribed(user, album.creator)
    if video.visibility == "public":
        return True
    if not authenticated:
        return False
    if video.visibility == "pay_per_view":
        return VideoPurchase.objects.filter(user=user, video=video).exists()
    return is_subscribed(user, video.creator)
