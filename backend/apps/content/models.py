from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator
from django.db import models
from django.db.models import Q
from django.conf import settings


class Album(models.Model):
    class Visibility(models.TextChoices):
        PUBLIC = "public", "Público"
        SUBSCRIBERS = "subscribers", "Solo suscriptores"
        PAY_PER_VIEW = "pay_per_view", "Pago por álbum"

    creator = models.ForeignKey("creators.CreatorProfile", on_delete=models.CASCADE, related_name="albums")
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True, max_length=1000)
    visibility = models.CharField(max_length=12, choices=Visibility.choices, default=Visibility.SUBSCRIBERS)
    price_credits = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def owner_user(self):
        return self.creator.user


class AlbumPurchase(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="album_purchases")
    album = models.ForeignKey(Album, on_delete=models.CASCADE, related_name="purchases")
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "album"], name="one_album_purchase_per_user")]


class CreatorPromotion(models.Model):
    class MediaType(models.TextChoices):
        IMAGE = "image", "Imagen subida"
        VIDEO = "video", "Video del canal"
        PHOTO = "photo", "Foto del canal"

    creator = models.ForeignKey("creators.CreatorProfile", on_delete=models.CASCADE, related_name="promotions")
    media_type = models.CharField(max_length=5, choices=MediaType.choices, default=MediaType.IMAGE)
    image = models.ImageField(upload_to="promotions/", blank=True, null=True)
    video = models.ForeignKey("Video", on_delete=models.CASCADE, null=True, blank=True, related_name="promotions")
    photo = models.ForeignKey("PhotoPost", on_delete=models.CASCADE, null=True, blank=True, related_name="promotions")
    title = models.CharField(max_length=80)
    caption = models.CharField(max_length=180, blank=True)
    position = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["position", "-created_at"]

    @property
    def owner_user(self):
        return self.creator.user


class Video(models.Model):
    class Visibility(models.TextChoices):
        PUBLIC = "public", "Público"
        SUBSCRIBERS = "subscribers", "Solo suscriptores"
        PAY_PER_VIEW = "pay_per_view", "Pago por video"

    creator = models.ForeignKey("creators.CreatorProfile", on_delete=models.CASCADE, related_name="videos")
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True, max_length=1000)
    file = models.FileField(upload_to="videos/")
    thumbnail = models.ImageField(upload_to="thumbnails/", blank=True)
    visibility = models.CharField(max_length=12, choices=Visibility.choices, default=Visibility.SUBSCRIBERS)
    price_credits = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)
    album = models.ForeignKey(Album, null=True, blank=True, on_delete=models.PROTECT, related_name="videos")
    view_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def owner_user(self):
        return self.creator.user


class VideoPurchase(models.Model):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="video_purchases")
    video = models.ForeignKey(Video, on_delete=models.CASCADE, related_name="purchases")
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "video"], name="one_video_purchase_per_user")]


class ContentView(models.Model):
    class ContentType(models.TextChoices):
        PROFILE = "profile", "Perfil"
        VIDEO = "video", "Video"
        PHOTO = "photo", "Foto"

    content_type = models.CharField(max_length=10, choices=ContentType.choices)
    object_id = models.PositiveBigIntegerField()
    viewer_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["content_type", "object_id", "viewer_hash"], name="unique_content_viewer")
        ]
        indexes = [models.Index(fields=["content_type", "object_id"], name="content_view_lookup")]


class ContentComment(models.Model):
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="content_comments")
    photo = models.ForeignKey("PhotoPost", null=True, blank=True, on_delete=models.CASCADE, related_name="comments")
    video = models.ForeignKey("Video", null=True, blank=True, on_delete=models.CASCADE, related_name="comments")
    text = models.TextField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [models.CheckConstraint(
            condition=(Q(photo__isnull=False, video__isnull=True) | Q(photo__isnull=True, video__isnull=False)),
            name="comment_has_one_media",
        )]


class PhotoPost(models.Model):
    class Visibility(models.TextChoices):
        PUBLIC = "public", "Pública"
        SUBSCRIBERS = "subscribers", "Solo suscriptores"
        PAY_PER_VIEW = "pay_per_view", "Pago por foto"

    creator = models.ForeignKey("creators.CreatorProfile", on_delete=models.CASCADE, related_name="photos")
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True, max_length=1000)
    image = models.ImageField(upload_to="photos/")
    visibility = models.CharField(max_length=12, choices=Visibility.choices, default=Visibility.SUBSCRIBERS)
    price_credits = models.PositiveIntegerField(default=0)
    album = models.ForeignKey(Album, null=True, blank=True, on_delete=models.PROTECT, related_name="photos")
    view_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def owner_user(self):
        return self.creator.user


class PhotoPurchase(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="photo_purchases")
    photo = models.ForeignKey(PhotoPost, on_delete=models.CASCADE, related_name="purchases")
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "photo"], name="one_photo_purchase_per_user")]


class ContentLike(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="content_likes")
    photo = models.ForeignKey(PhotoPost, null=True, blank=True, on_delete=models.CASCADE, related_name="likes")
    video = models.ForeignKey(Video, null=True, blank=True, on_delete=models.CASCADE, related_name="likes")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=(Q(photo__isnull=False, video__isnull=True) | Q(photo__isnull=True, video__isnull=False)), name="like_has_one_media"),
            models.UniqueConstraint(fields=["user", "photo"], condition=Q(photo__isnull=False), name="unique_user_photo_like"),
            models.UniqueConstraint(fields=["user", "video"], condition=Q(video__isnull=False), name="unique_user_video_like"),
        ]


class ContentRating(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="content_ratings")
    photo = models.ForeignKey(PhotoPost, null=True, blank=True, on_delete=models.CASCADE, related_name="ratings")
    video = models.ForeignKey(Video, null=True, blank=True, on_delete=models.CASCADE, related_name="ratings")
    stars = models.PositiveSmallIntegerField()
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=(Q(photo__isnull=False, video__isnull=True) | Q(photo__isnull=True, video__isnull=False)), name="rating_has_one_media"),
            models.CheckConstraint(condition=Q(stars__gte=1, stars__lte=5), name="rating_stars_1_5"),
            models.UniqueConstraint(fields=["user", "photo"], condition=Q(photo__isnull=False), name="unique_user_photo_rating"),
            models.UniqueConstraint(fields=["user", "video"], condition=Q(video__isnull=False), name="unique_user_video_rating"),
        ]


class Advertisement(models.Model):
    title = models.CharField(max_length=120)
    image = models.ImageField(upload_to="ads/images/", blank=True)
    video = models.FileField(upload_to="ads/videos/", blank=True, validators=[FileExtensionValidator(["mp4", "webm", "mov", "m4v"])])
    target_url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)
    position = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["position", "-created_at"]

    def clean(self):
        if bool(self.image) == bool(self.video):
            raise ValidationError("Selecciona una imagen o un video para el anuncio.")

    def __str__(self):
        return self.title


class FeaturedVideo(models.Model):
    """Los destacados de una creadora para una semana (week_start = lunes). Opcional: sin filas, no se muestra."""

    creator = models.ForeignKey("creators.CreatorProfile", on_delete=models.CASCADE, related_name="featured")
    video = models.ForeignKey(Video, on_delete=models.CASCADE, related_name="+")
    position = models.PositiveSmallIntegerField()
    week_start = models.DateField()

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["creator", "week_start", "position"], name="unique_featured_position"),
            models.UniqueConstraint(fields=["creator", "week_start", "video"], name="unique_featured_video"),
            models.CheckConstraint(condition=Q(position__gte=1, position__lte=10), name="featured_position_1_10"),
        ]
