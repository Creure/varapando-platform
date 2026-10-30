from rest_framework import serializers
from django.urls import reverse
from django.core import signing
from django.core.validators import FileExtensionValidator
from django.db.models import Avg

from .access import can_view
from .models import Album, Advertisement, ContentComment, CreatorPromotion, PhotoPost, Video


class ContentFeedbackFields(serializers.Serializer):
    likes_count = serializers.SerializerMethodField()
    liked_by_me = serializers.SerializerMethodField()
    rating_average = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()
    my_rating = serializers.SerializerMethodField()

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_liked_by_me(self, obj):
        user = self.context.get("request").user if self.context.get("request") else None
        return bool(user and user.is_authenticated and obj.likes.filter(user=user).exists())

    def get_rating_average(self, obj):
        return round(float(obj.ratings.aggregate(value=Avg("stars"))["value"] or 0), 2)

    def get_rating_count(self, obj):
        return obj.ratings.count()

    def get_my_rating(self, obj):
        user = self.context.get("request").user if self.context.get("request") else None
        if not user or not user.is_authenticated:
            return None
        rating = obj.ratings.filter(user=user).values_list("stars", flat=True).first()
        return rating


class ContentCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.username", read_only=True)

    class Meta:
        model = ContentComment
        fields = ["id", "author", "author_name", "photo", "video", "text", "created_at"]
        read_only_fields = ["id", "author", "author_name", "photo", "video", "created_at"]

    def validate_text(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("El comentario no puede estar vacío.")
        return value


class VideoSerializer(serializers.ModelSerializer, ContentFeedbackFields):
    creator = serializers.CharField(source="creator.handle", read_only=True)
    locked = serializers.SerializerMethodField()
    album = serializers.PrimaryKeyRelatedField(queryset=Album.objects.all(), required=False, allow_null=True)

    class Meta:
        model = Video
        fields = ["id", "creator", "title", "description", "file", "thumbnail",
                  "visibility", "price_credits", "is_published", "album", "view_count", "created_at", "locked",
                  "likes_count", "liked_by_me", "rating_average", "rating_count", "my_rating"]
        read_only_fields = ["view_count", "created_at"]

    def validate_thumbnail(self, image):
        if image.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("La miniatura no puede superar 10 MB.")
        return image

    def validate(self, attrs):
        visibility = attrs.get("visibility", getattr(self.instance, "visibility", "subscribers"))
        price = attrs.get("price_credits", getattr(self.instance, "price_credits", 0))
        if visibility == "pay_per_view" and price < 1:
            raise serializers.ValidationError({"price_credits": "Indica un precio mayor que cero para el pago por video."})
        if visibility != "pay_per_view":
            attrs["price_credits"] = 0
        album = attrs.get("album", getattr(self.instance, "album", None))
        request = self.context.get("request")
        if album and (not request or album.creator.user_id != request.user.id):
            raise serializers.ValidationError({"album": "Solo puedes agregar contenido a tus propios álbumes."})
        return attrs

    def get_locked(self, obj):
        return not can_view(self.context["request"].user, obj)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.thumbnail and instance.is_published and (not instance.album_id or instance.album.is_published):
            request = self.context.get("request")
            url = reverse("video-thumbnail", kwargs={"pk": instance.pk})
            data["thumbnail"] = request.build_absolute_uri(url) if request else url
        if data["locked"]:
            data["file"] = None
        elif instance.file:
            request = self.context.get("request")
            url = reverse("video-stream", kwargs={"pk": instance.pk})
            if request:
                ticket = signing.dumps({"user_id": request.user.pk if request.user.is_authenticated else None})
                data["file"] = request.build_absolute_uri(f"{url}?ticket={ticket}")
            else:
                data["file"] = url
        return data


class PhotoSerializer(serializers.ModelSerializer, ContentFeedbackFields):
    creator = serializers.CharField(source="creator.handle", read_only=True)
    locked = serializers.SerializerMethodField()
    album = serializers.PrimaryKeyRelatedField(queryset=Album.objects.all(), required=False, allow_null=True)

    class Meta:
        model = PhotoPost
        fields = ["id", "creator", "title", "description", "image", "visibility", "price_credits", "album", "view_count", "created_at", "locked",
                  "likes_count", "liked_by_me", "rating_average", "rating_count", "my_rating"]
        read_only_fields = ["view_count", "created_at"]

    def validate_album(self, album):
        request = self.context.get("request")
        if album and (not request or album.creator.user_id != request.user.id):
            raise serializers.ValidationError("Solo puedes agregar contenido a tus propios álbumes.")
        return album

    def validate(self, attrs):
        visibility = attrs.get("visibility", getattr(self.instance, "visibility", "subscribers"))
        price = attrs.get("price_credits", getattr(self.instance, "price_credits", 0))
        album = attrs.get("album", getattr(self.instance, "album", None))
        if visibility == "pay_per_view" and not album and price < 1:
            raise serializers.ValidationError({"price_credits": "Indica un precio mayor que cero para vender la foto."})
        if visibility != "pay_per_view" or album:
            attrs["price_credits"] = 0
        return attrs

    def get_locked(self, obj):
        return not can_view(self.context["request"].user, obj)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data["locked"]:
            data["image"] = None
        elif instance.image:
            request = self.context.get("request")
            url = reverse("photo-image", kwargs={"pk": instance.pk})
            if request:
                ticket = signing.dumps({
                    "user_id": request.user.pk if request.user.is_authenticated else None,
                    "viewer_id": request.headers.get("X-Viewer-ID", ""),
                })
                data["image"] = request.build_absolute_uri(f"{url}?ticket={ticket}")
            else:
                data["image"] = url
        return data


class AdvertisementSerializer(serializers.ModelSerializer):
    media_type = serializers.SerializerMethodField()
    media_url = serializers.SerializerMethodField()
    image_file = serializers.ImageField(write_only=True, required=False)
    video_file = serializers.FileField(write_only=True, required=False, validators=[FileExtensionValidator(["mp4", "webm", "mov", "m4v"])])

    class Meta:
        model = Advertisement
        fields = ["id", "title", "target_url", "media_type", "media_url", "image_file", "video_file", "is_active", "position", "created_at"]
        read_only_fields = ["id", "media_type", "media_url", "created_at"]

    def validate(self, attrs):
        image = attrs.get("image_file")
        video = attrs.get("video_file")
        if image and video:
            raise serializers.ValidationError("Selecciona una imagen o un video, no ambos.")
        if self.instance is None and not (image or video):
            raise serializers.ValidationError("Selecciona una imagen o un video para el anuncio.")
        return attrs

    def create(self, validated_data):
        validated_data["image"] = validated_data.pop("image_file", "")
        validated_data["video"] = validated_data.pop("video_file", "")
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("image_file", None)
        validated_data.pop("video_file", None)
        return super().update(instance, validated_data)

    def get_media_type(self, obj):
        return "video" if obj.video else "image"

    def get_media_url(self, obj):
        media = obj.video if obj.video else obj.image
        request = self.context.get("request")
        url = media.url
        return request.build_absolute_uri(url) if request else url


class AlbumSerializer(serializers.ModelSerializer):
    creator = serializers.CharField(source="creator.handle", read_only=True)
    locked = serializers.SerializerMethodField()
    video_count = serializers.SerializerMethodField()
    photo_count = serializers.SerializerMethodField()
    videos = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()

    class Meta:
        model = Album
        fields = ["id", "creator", "title", "description", "visibility", "price_credits", "is_published", "video_count", "photo_count", "locked", "created_at"]
        read_only_fields = ["created_at"]

    def validate(self, attrs):
        visibility = attrs.get("visibility", getattr(self.instance, "visibility", "subscribers"))
        price = attrs.get("price_credits", getattr(self.instance, "price_credits", 0))
        if visibility == "pay_per_view" and price < 1:
            raise serializers.ValidationError({"price_credits": "Indica un precio mayor que cero para vender el álbum."})
        if visibility != "pay_per_view":
            attrs["price_credits"] = 0
        return attrs

    def get_locked(self, obj):
        return not can_view(self.context["request"].user, obj)

    def get_video_count(self, obj):
        return obj.videos.filter(is_published=True).count()

    def get_photo_count(self, obj):
        return obj.photos.count()


class CreatorPromotionSerializer(serializers.ModelSerializer):
    creator = serializers.CharField(source="creator.display_name", read_only=True)
    handle = serializers.CharField(source="creator.handle", read_only=True)
    theme = serializers.JSONField(source="creator.theme", read_only=True)
    video = serializers.PrimaryKeyRelatedField(queryset=Video.objects.all(), required=False, allow_null=True)
    photo = serializers.PrimaryKeyRelatedField(queryset=PhotoPost.objects.all(), required=False, allow_null=True)
    media_url = serializers.SerializerMethodField()
    poster = serializers.SerializerMethodField()

    class Meta:
        model = CreatorPromotion
        fields = ["id", "creator", "handle", "image", "video", "photo", "media_type", "media_url", "poster", "title", "caption", "position", "is_active", "theme", "created_at"]
        read_only_fields = ["created_at"]

    def validate_image(self, image):
        if image and image.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("La imagen promocional no puede superar 10 MB.")
        return image

    def validate(self, attrs):
        media_type = attrs.get("media_type", self.instance.media_type if self.instance else CreatorPromotion.MediaType.IMAGE)
        video = attrs.get("video", self.instance.video if self.instance else None)
        photo = attrs.get("photo", self.instance.photo if self.instance else None)
        image = attrs.get("image", self.instance.image if self.instance else None)
        request = self.context.get("request")

        if media_type == CreatorPromotion.MediaType.VIDEO:
            if not video:
                raise serializers.ValidationError({"video": "Elige un video del canal para promocionarlo."})
            if not request or video.creator.user_id != request.user.id:
                raise serializers.ValidationError({"video": "Solo puedes promocionar tus propios videos."})
            public = video.is_published and (
                (video.album.is_published and video.album.visibility == Album.Visibility.PUBLIC)
                if video.album_id else video.visibility == Video.Visibility.PUBLIC
            )
            if not public:
                raise serializers.ValidationError({"video": "El video debe estar publicado y tener acceso público para usarlo en una promoción."})
            attrs.update({"video": video, "photo": None, "image": None})
        elif media_type == CreatorPromotion.MediaType.PHOTO:
            if not photo:
                raise serializers.ValidationError({"photo": "Elige una foto del canal para promocionarla."})
            if not request or photo.creator.user_id != request.user.id:
                raise serializers.ValidationError({"photo": "Solo puedes promocionar tus propias fotos."})
            public = (
                (photo.album.is_published and photo.album.visibility == Album.Visibility.PUBLIC)
                if photo.album_id else photo.visibility == PhotoPost.Visibility.PUBLIC
            )
            if not public:
                raise serializers.ValidationError({"photo": "La foto debe tener acceso público para usarla en una promoción."})
            attrs.update({"video": None, "photo": photo, "image": None})
        else:
            if not image:
                raise serializers.ValidationError({"image": "Sube una imagen promocional."})
            attrs.update({"video": None, "photo": None})
        return attrs

    def validate_position(self, value):
        if value > 4:
            raise serializers.ValidationError("El orden debe estar entre 0 y 4.")
        return value

    def get_media_url(self, obj):
        request = self.context.get("request")
        if obj.video_id:
            return VideoSerializer(obj.video, context=self.context).data.get("file")
        if obj.photo_id:
            return PhotoSerializer(obj.photo, context=self.context).data.get("image")
        if obj.image:
            url = obj.image.url
            return request.build_absolute_uri(url) if request else url
        return None

    def get_poster(self, obj):
        if obj.video_id and obj.video.thumbnail:
            request = self.context.get("request")
            url = obj.video.thumbnail.url
            return request.build_absolute_uri(url) if request else url
        if obj.photo_id:
            return self.get_media_url(obj)
        return self.get_media_url(obj)
