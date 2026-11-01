from apps.subscriptions.services import is_subscribed
from .models import Album, AlbumPurchase, PhotoPost, PhotoPurchase, VideoPurchase


def can_view(user, video) -> bool:
    if not video.creator.user.is_active:
        return False
    authenticated = bool(user and user.is_authenticated)
    if authenticated and (user.is_superuser or user.role == "admin"):
        return True
    owner = authenticated and video.creator.user_id == user.id
    if hasattr(video, "is_published") and not video.is_published:
        return owner
    if owner:
        return True
    if authenticated and user.role == "creator":
        if isinstance(video, Album):
            return video.visibility == "public"
        album = getattr(video, "album", None)
        if album:
            return album.is_published and album.visibility == "public"
        return video.visibility == "public"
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
            purchase_model = PhotoPurchase if isinstance(video, PhotoPost) else VideoPurchase
            media_field = "photo" if isinstance(video, PhotoPost) else "video"
            return purchase_model.objects.filter(user=user, **{media_field: video}).exists()
    return is_subscribed(user, video.creator)
