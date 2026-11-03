from datetime import date, timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Avg, Count, Q
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.decorators import action, api_view, permission_classes
from django.http import FileResponse, StreamingHttpResponse, HttpResponse
from mimetypes import guess_type
from django.core import signing
from django.contrib.auth import get_user_model

from apps.creators.models import CreatorProfile
from apps.subscriptions.models import Subscription
from apps.wallet import services as wallet
from core.permissions import IsCreator, IsOwnerOrReadOnly

from .models import Album, AlbumPurchase, Advertisement, ContentComment, ContentLike, ContentRating, ContentView, CreatorPromotion, FeaturedVideo, PhotoPost, PhotoPurchase, Video, VideoPurchase
from .serializers import AlbumSerializer, AdvertisementSerializer, ContentCommentSerializer, CreatorPromotionSerializer, PhotoSerializer, VideoSerializer
from .access import can_view
from .view_tracking import record_content_view


class ForYouFeedView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    page_size = 24

    def get(self, request):
        user = request.user
        if user.role not in {"fan", "creator"}:
            raise PermissionDenied("Esta sección está disponible para fans y creadoras.")

        owner = Q(creator__user=user)
        if user.role == "creator":
            accessible = (
                Q(album__isnull=True, visibility="public")
                | Q(album__is_published=True, album__visibility="public")
            )
        else:
            subscribed_creators = Subscription.objects.filter(
                fan=user,
                status__in=[Subscription.Status.ACTIVE, Subscription.Status.CANCELLED],
                current_period_end__gt=timezone.now(),
            ).values("tier__creator_id")
            purchased_albums = AlbumPurchase.objects.filter(user=user).values("album_id")
            purchased_videos = VideoPurchase.objects.filter(user=user).values("video_id")
            purchased_photos = PhotoPurchase.objects.filter(user=user).values("photo_id")

            album_access = Q(album__is_published=True) & (
                Q(album__visibility="public")
                | Q(album__visibility="subscribers", creator_id__in=subscribed_creators)
                | Q(album__visibility="pay_per_view", album_id__in=purchased_albums)
            )
            video_access = Q(album__isnull=True) & (
                Q(visibility="public")
                | Q(visibility="subscribers", creator_id__in=subscribed_creators)
                | Q(visibility="pay_per_view", id__in=purchased_videos)
            )
            photo_access = Q(album__isnull=True) & (
                Q(visibility="public")
                | Q(visibility="subscribers", creator_id__in=subscribed_creators)
                | Q(visibility="pay_per_view", id__in=purchased_photos)
            )
            accessible = album_access | video_access
            photo_accessible = album_access | photo_access
            photo_filter = owner | photo_accessible
        if user.role == "creator":
            photo_filter = owner | accessible

        videos = Video.objects.select_related("creator__user", "album").filter(
            creator__user__is_active=True,
        ).filter(owner | (Q(is_published=True) & accessible)).annotate(
            comments_count=Count("comments"),
        ).order_by("-created_at", "-id")
        photos = PhotoPost.objects.select_related("creator__user", "album").filter(
            creator__user__is_active=True,
        ).filter(photo_filter).annotate(
            comments_count=Count("comments"),
        ).order_by("-created_at", "-id")

        try:
            page_number = max(1, int(request.query_params.get("page", "1")))
        except (TypeError, ValueError):
            return Response({"detail": "El número de página no es válido."}, status=status.HTTP_404_NOT_FOUND)

        total = videos.count() + photos.count()
        last_page = max(1, (total + self.page_size - 1) // self.page_size)
        if page_number > last_page:
            return Response({"detail": "La página solicitada no existe."}, status=status.HTTP_404_NOT_FOUND)
        offset = (page_number - 1) * self.page_size
        end = offset + self.page_size
        rows = [(item.created_at, "video", item) for item in videos[:end]]
        rows.extend((item.created_at, "photo", item) for item in photos[:end])
        rows.sort(key=lambda row: (row[0], row[2].id), reverse=True)

        results = []
        for _, kind, item in rows[offset:end]:
            serializer = VideoSerializer if kind == "video" else PhotoSerializer
            album = item.album
            album_data = {"id": album.id, "title": album.title, "visibility": album.visibility} if album else None
            results.append({
                "kind": kind,
                "item": serializer(item, context={"request": request}).data,
                "album": album_data,
                "comments_count": item.comments_count,
            })

        def page_link(number):
            if number < 1 or number > last_page:
                return None
            params = request.query_params.copy()
            params["page"] = str(number)
            return request.build_absolute_uri(f"{request.path}?{params.urlencode()}")

        return Response({
            "count": total,
            "next": page_link(page_number + 1),
            "previous": page_link(page_number - 1),
            "results": results,
        })


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def stream_video(request, pk):
    video = Video.objects.select_related("creator__user").filter(pk=pk).first()
    if not video:
        return Response({"detail": "Video no encontrado."}, status=404)
    try:
        payload = signing.loads(request.query_params.get("ticket", ""), max_age=43200)
    except signing.BadSignature:
        return Response({"detail": "Enlace de reproducci?n vencido. Recarga la p?gina."}, status=403)
    viewer = None
    if payload.get("user_id") is not None:
        viewer = get_user_model().objects.filter(pk=payload["user_id"], is_active=True).first()
    if not can_view(viewer, video):
        return Response({"detail": "Necesitas una suscripci?n activa para ver este video."}, status=403)
    file_obj = video.file.open("rb")
    size = video.file.size
    content_type = guess_type(video.file.name)[0] or "application/octet-stream"
    range_header = request.headers.get("Range", "")
    start, end = 0, size - 1
    status_code = 200
    if range_header.startswith("bytes="):
        try:
            first, last = range_header[6:].split("-", 1)
            start = int(first) if first else max(0, size - int(last))
            end = min(int(last), size - 1) if last else size - 1
            if start > end or start >= size:
                raise ValueError()
            status_code = 206
        except ValueError:
            file_obj.close()
            return HttpResponse(status=416, headers={"Content-Range": f"bytes */{size}"})
    file_obj.seek(start)
    remaining = end - start + 1
    nonlocal_remaining = [remaining]
    def body():
        try:
            while nonlocal_remaining[0] > 0:
                chunk = file_obj.read(min(1024 * 1024, nonlocal_remaining[0]))
                if not chunk: break
                nonlocal_remaining[0] -= len(chunk)
                yield chunk
        finally:
            file_obj.close()
    response = StreamingHttpResponse(body(), status=status_code, content_type=content_type)
    response["Content-Length"] = str(remaining)
    response["Accept-Ranges"] = "bytes"
    if status_code == 206:
        response["Content-Range"] = f"bytes {start}-{end}/{size}"
    response["Content-Disposition"] = "inline"
    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"
    return response


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def serve_video_thumbnail(request, pk):
    video = Video.objects.select_related("album").filter(pk=pk, is_published=True).first()
    if not video or (video.album_id and not video.album.is_published):
        return Response({"detail": "Miniatura no encontrada."}, status=404)
    if not video.thumbnail:
        return Response({"detail": "Este video no tiene miniatura."}, status=404)
    response = FileResponse(video.thumbnail.open("rb"), content_type=guess_type(video.thumbnail.name)[0] or "image/jpeg")
    response["Cache-Control"] = "public, max-age=3600"
    response["X-Content-Type-Options"] = "nosniff"
    return response


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def serve_photo(request, pk):
    photo = PhotoPost.objects.select_related("creator__user").filter(pk=pk).first()
    if not photo:
        return Response({"detail": "Foto no encontrada."}, status=404)
    try:
        payload = signing.loads(request.query_params.get("ticket", ""), max_age=43200)
    except signing.BadSignature:
        return Response({"detail": "El enlace de la foto venció. Recarga la página."}, status=403)
    viewer = None
    if payload.get("user_id") is not None:
        viewer = get_user_model().objects.filter(pk=payload["user_id"], is_active=True).first()
    if not can_view(viewer, photo):
        return Response({"detail": "Necesitas una suscripción activa para ver esta foto."}, status=403)
    record_content_view(ContentView.ContentType.PHOTO, photo, viewer, payload.get("viewer_id", ""))
    response = FileResponse(photo.image.open("rb"), content_type=guess_type(photo.image.name)[0] or "image/jpeg")
    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"
    return response


class ContentCommentListCreateView(APIView):
    permission_classes = [permissions.AllowAny]
    media_type = ""

    def get_media(self, media_type, pk):
        model = PhotoPost if media_type == "photo" else Video
        return model.objects.select_related("creator__user", "album").filter(pk=pk).first()

    def get(self, request, media_type, pk):
        media = self.get_media(media_type, pk)
        if media is None:
            return Response({"detail": "Contenido no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not can_view(request.user, media):
            return Response({"detail": "No tienes acceso a este contenido."}, status=status.HTTP_403_FORBIDDEN)
        field = "photo" if media_type == "photo" else "video"
        comments = ContentComment.objects.filter(**{field: media}).select_related("author")
        return Response(ContentCommentSerializer(comments, many=True).data)

    def post(self, request, media_type, pk):
        if not request.user.is_authenticated:
            return Response({"detail": "Inicia sesión para comentar."}, status=status.HTTP_401_UNAUTHORIZED)
        media = self.get_media(media_type, pk)
        if media is None:
            return Response({"detail": "Contenido no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not can_view(request.user, media):
            return Response({"detail": "No tienes acceso a este contenido."}, status=status.HTTP_403_FORBIDDEN)
        field = "photo" if media_type == "photo" else "video"
        serializer = ContentCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(author=request.user, **{field: media})
        return Response(ContentCommentSerializer(comment).data, status=status.HTTP_201_CREATED)


class ContentFeedbackView(APIView):
    """Create or remove a like, or save a 1–5 star rating for accessible media."""
    permission_classes = [permissions.AllowAny]

    def get_media(self, media_type, pk):
        model = PhotoPost if media_type == "photo" else Video
        return model.objects.select_related("creator__user", "album").filter(pk=pk).first()

    def get(self, request, media_type, pk, kind):
        if kind not in {"like", "rating"}:
            return Response({"detail": "Interacción no válida."}, status=404)
        media = self.get_media(media_type, pk)
        if media is None:
            return Response({"detail": "Contenido no encontrado."}, status=404)
        if not can_view(request.user, media):
            return Response({"detail": "No tienes acceso a este contenido."}, status=403)
        field = "photo" if media_type == "photo" else "video"
        data = {
            "liked": bool(request.user.is_authenticated and ContentLike.objects.filter(user=request.user, **{field: media}).exists()),
            "likes_count": ContentLike.objects.filter(**{field: media}).count(),
            "rating_average": round(float(media.ratings.aggregate(value=Avg("stars"))["value"] or 0), 2),
            "rating_count": media.ratings.count(),
            "my_rating": ContentRating.objects.filter(user=request.user, **{field: media}).values_list("stars", flat=True).first() if request.user.is_authenticated else None,
        }
        return Response(data)

    def post(self, request, media_type, pk, kind):
        if kind not in {"like", "rating"}:
            return Response({"detail": "Interacción no válida."}, status=404)
        if not request.user.is_authenticated:
            return Response({"detail": "Inicia sesión para interactuar."}, status=401)
        media = self.get_media(media_type, pk)
        if media is None:
            return Response({"detail": "Contenido no encontrado."}, status=404)
        if not can_view(request.user, media):
            return Response({"detail": "No tienes acceso a este contenido."}, status=403)
        if media.creator.user_id == request.user.id:
            return Response({"detail": "No puedes calificar ni dar like a tu propio contenido."}, status=403)
        field = "photo" if media_type == "photo" else "video"
        if kind == "like":
            ContentLike.objects.get_or_create(user=request.user, **{field: media})
        else:
            try:
                stars = int(request.data.get("stars", 0))
            except (TypeError, ValueError):
                stars = 0
            if not 1 <= stars <= 5:
                return Response({"detail": "La calificación debe ser de 1 a 5 estrellas."}, status=400)
            ContentRating.objects.update_or_create(user=request.user, **{field: media}, defaults={"stars": stars})
        return self.get(request, media_type, pk, kind)

    def delete(self, request, media_type, pk, kind):
        if kind not in {"like", "rating"}:
            return Response({"detail": "Interacción no válida."}, status=404)
        if not request.user.is_authenticated:
            return Response({"detail": "Inicia sesión para interactuar."}, status=401)
        media = self.get_media(media_type, pk)
        if media is None:
            return Response({"detail": "Contenido no encontrado."}, status=404)
        if not can_view(request.user, media):
            return Response({"detail": "No tienes acceso a este contenido."}, status=403)
        field = "photo" if media_type == "photo" else "video"
        model = ContentLike if kind == "like" else ContentRating
        model.objects.filter(user=request.user, **{field: media}).delete()
        return self.get(request, media_type, pk, kind)


class ContentCommentDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        comment = ContentComment.objects.select_related("photo__creator__user", "video__creator__user").filter(pk=pk).first()
        if comment is None:
            return Response({"detail": "Comentario no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        creator = comment.photo.creator if comment.photo_id else comment.video.creator
        if comment.author_id != request.user.id and creator.user_id != request.user.id and not (request.user.is_staff or request.user.role == "admin"):
            return Response({"detail": "No puedes eliminar este comentario."}, status=status.HTTP_403_FORBIDDEN)
        comment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def current_week_start() -> date:
    today = date.today()
    return today - timedelta(days=today.weekday())


class VideoViewSet(viewsets.ModelViewSet):
    serializer_class = VideoSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]

    def get_queryset(self):
        qs = Video.objects.select_related("creator__user").filter(creator__user__is_active=True)
        handle = self.request.query_params.get("creator")
        if handle:
            qs = qs.filter(creator__handle=handle)
        user = self.request.user
        if user.is_authenticated and (user.is_superuser or user.role == "admin"):
            return qs
        owner = getattr(getattr(self.request.user, "creator_profile", None), "handle", None) if self.request.user.is_authenticated else None
        if owner and handle == owner:
            return qs
        if not handle and owner:
            return qs.filter(creator__handle=owner)
        qs = qs.filter(is_published=True).filter(Q(album__isnull=True) | Q(album__is_published=True))
        return qs

    def perform_create(self, serializer):
        if not hasattr(self.request.user, "creator_profile"):
            raise PermissionDenied("Crea tu perfil de creadora primero.")
        serializer.save(creator=self.request.user.creator_profile)

    @action(detail=True, methods=["post"], permission_classes=[permissions.AllowAny])
    def view(self, request, pk=None):
        video = Video.objects.select_related("creator__user").filter(pk=pk).first()
        if not video:
            return Response({"detail": "Video no encontrado."}, status=status.HTTP_404_NOT_FOUND)
        if not can_view(request.user, video):
            return Response({"detail": "No tienes acceso a este video."}, status=status.HTTP_403_FORBIDDEN)
        record_content_view(ContentView.ContentType.VIDEO, video, request.user, request.headers.get("X-Viewer-ID", ""))
        video.refresh_from_db(fields=["view_count"])
        return Response({"view_count": video.view_count})

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    @transaction.atomic
    def purchase(self, request, pk=None):
        if request.user.role != "fan":
            return Response({"detail": "Solo las cuentas fan pueden comprar contenido."}, status=status.HTTP_403_FORBIDDEN)
        video = Video.objects.select_for_update().select_related("creator__user").get(pk=pk)
        if not video.creator.user.is_active:
            return Response({"detail": "Este canal no está disponible."}, status=404)
        if video.album_id:
            return Response({"detail": "Este video forma parte de un álbum y se compra desde su álbum."}, status=status.HTTP_400_BAD_REQUEST)
        if video.visibility != Video.Visibility.PAY_PER_VIEW:
            return Response({"detail": "Este video no se vende por separado."}, status=status.HTTP_400_BAD_REQUEST)
        if video.creator.user_id == request.user.id:
            return Response({"purchased": True, "already_purchased": True})
        if VideoPurchase.objects.filter(user=request.user, video=video).exists():
            return Response({"purchased": True, "already_purchased": True})
        try:
            wallet.pay_creator(
                request.user,
                video.creator.user,
                video.price_credits,
                "video_purchase",
                {"video_id": video.id, "video_title": video.title, "creator": video.creator.handle},
            )
        except wallet.InsufficientFunds:
            return Response({"detail": "Saldo insuficiente."}, status=status.HTTP_402_PAYMENT_REQUIRED)
        VideoPurchase.objects.create(user=request.user, video=video)
        return Response({"purchased": True, "balance": wallet.balance(wallet.user_account(request.user))})


class PhotoViewSet(viewsets.ModelViewSet):
    serializer_class = PhotoSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        qs = PhotoPost.objects.select_related("creator__user").filter(creator__user__is_active=True)
        handle = self.request.query_params.get("creator")
        user = self.request.user
        if user.is_authenticated and (user.is_superuser or user.role == "admin"):
            return qs.filter(creator__handle=handle) if handle else qs
        owner = getattr(getattr(self.request.user, "creator_profile", None), "handle", None) if self.request.user.is_authenticated else None
        if handle:
            qs = qs.filter(creator__handle=handle)
        elif owner:
            qs = qs.filter(creator__handle=owner)
        else:
            return qs.none()
        return qs if handle == owner or (not handle and owner) else qs.filter(Q(album__isnull=True) | Q(album__is_published=True))

    def perform_create(self, serializer):
        if not hasattr(self.request.user, "creator_profile"):
            raise PermissionDenied("Crea tu perfil de creadora primero.")
        serializer.save(creator=self.request.user.creator_profile)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    @transaction.atomic
    def purchase(self, request, pk=None):
        if request.user.role != "fan":
            return Response({"detail": "Solo las cuentas fan pueden comprar contenido."}, status=status.HTTP_403_FORBIDDEN)
        photo = PhotoPost.objects.select_for_update().select_related("creator__user").get(pk=pk)
        if not photo.creator.user.is_active:
            return Response({"detail": "Este canal no está disponible."}, status=404)
        if photo.album_id:
            return Response({"detail": "Esta foto forma parte de un álbum y se compra desde su álbum."}, status=400)
        if photo.visibility != PhotoPost.Visibility.PAY_PER_VIEW:
            return Response({"detail": "Esta foto no se vende por separado."}, status=400)
        if photo.creator.user_id == request.user.id or PhotoPurchase.objects.filter(user=request.user, photo=photo).exists():
            return Response({"purchased": True, "already_purchased": True})
        try:
            wallet.pay_creator(request.user, photo.creator.user, photo.price_credits, "photo_purchase",
                               {"photo_id": photo.id, "photo_title": photo.title, "creator": photo.creator.handle})
        except wallet.InsufficientFunds:
            return Response({"detail": "Saldo insuficiente."}, status=402)
        PhotoPurchase.objects.create(user=request.user, photo=photo)
        return Response({"purchased": True, "balance": wallet.balance(wallet.user_account(request.user))})


class IsPlatformAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and (user.is_superuser or user.role == "admin"))


class AdvertisementViewSet(viewsets.ModelViewSet):
    serializer_class = AdvertisementSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]

    def get_queryset(self):
        queryset = Advertisement.objects.all()
        user = self.request.user
        if user.is_authenticated and (user.is_superuser or user.role == "admin"):
            return queryset
        return queryset.filter(is_active=True)


class CreatorPromotionViewSet(viewsets.ModelViewSet):
    serializer_class = CreatorPromotionSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    @staticmethod
    def public_media(qs):
        video_public = Q(media_type=CreatorPromotion.MediaType.VIDEO, video__is_published=True) & (
            Q(video__album__isnull=True, video__visibility=Video.Visibility.PUBLIC)
            | Q(video__album__is_published=True, video__album__visibility=Album.Visibility.PUBLIC)
        )
        photo_public = Q(media_type=CreatorPromotion.MediaType.PHOTO) & (
            Q(photo__album__isnull=True, photo__visibility=PhotoPost.Visibility.PUBLIC)
            | Q(photo__album__is_published=True, photo__album__visibility=Album.Visibility.PUBLIC)
        )
        return qs.filter(
            Q(media_type=CreatorPromotion.MediaType.IMAGE, image__isnull=False)
            | video_public
            | photo_public
        )

    def get_queryset(self):
        qs = CreatorPromotion.objects.select_related("creator__user")
        handle = self.request.query_params.get("creator")
        own_handle = getattr(getattr(self.request.user, "creator_profile", None), "handle", None) if self.request.user.is_authenticated else None
        if handle:
            qs = qs.filter(creator__handle=handle)
            if handle == own_handle:
                if not self.request.user.promotions_enabled:
                    return qs.none()
                return qs.filter(creator__user__is_active=True)
        return self.public_media(qs.filter(is_active=True, creator__user__is_active=True, creator__user__promotions_enabled=True))

    def perform_create(self, serializer):
        creator = getattr(self.request.user, "creator_profile", None)
        if not creator:
            raise PermissionDenied("Crea tu perfil de creadora primero.")
        if not self.request.user.promotions_enabled:
            raise PermissionDenied("La administración debe habilitar la publicidad para tu cuenta.")
        if creator.promotions.count() >= 5:
            raise ValidationError("Puedes tener hasta cinco imágenes promocionales. Elimina una para agregar otra.")
        serializer.save(creator=creator)

    def perform_update(self, serializer):
        if not self.request.user.promotions_enabled:
            raise PermissionDenied("La publicidad no está habilitada para tu cuenta.")
        serializer.save()


class AlbumViewSet(viewsets.ModelViewSet):
    serializer_class = AlbumSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]

    def get_queryset(self):
        qs = Album.objects.select_related("creator__user").filter(creator__user__is_active=True)
        handle = self.request.query_params.get("creator")
        if handle:
            qs = qs.filter(creator__handle=handle)
        user = self.request.user
        if user.is_authenticated and (user.is_superuser or user.role == "admin"):
            return qs
        owner = getattr(getattr(self.request.user, "creator_profile", None), "handle", None) if self.request.user.is_authenticated else None
        if owner and handle == owner:
            return qs
        if not handle and owner:
            return qs.filter(creator__handle=owner)
        return qs.filter(is_published=True)

    def perform_create(self, serializer):
        if not hasattr(self.request.user, "creator_profile"):
            raise PermissionDenied("Crea tu perfil de creadora primero.")
        serializer.save(creator=self.request.user.creator_profile)

    def destroy(self, request, *args, **kwargs):
        album = self.get_object()
        try:
            album.delete()
        except ProtectedError:
            return Response({"detail": "Mueve o elimina las fotos y videos antes de eliminar este álbum."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    @transaction.atomic
    def purchase(self, request, pk=None):
        if request.user.role != "fan":
            return Response({"detail": "Solo las cuentas fan pueden comprar contenido."}, status=status.HTTP_403_FORBIDDEN)
        album = Album.objects.select_for_update().select_related("creator__user").get(pk=pk)
        if not album.creator.user.is_active:
            return Response({"detail": "Este canal no está disponible."}, status=404)
        if not album.is_published:
            return Response({"detail": "Este álbum todavía no está publicado."}, status=status.HTTP_404_NOT_FOUND)
        if album.visibility != Album.Visibility.PAY_PER_VIEW:
            return Response({"detail": "Este álbum no se vende por separado."}, status=status.HTTP_400_BAD_REQUEST)
        if album.creator.user_id == request.user.id or AlbumPurchase.objects.filter(user=request.user, album=album).exists():
            return Response({"purchased": True, "already_purchased": True})
        try:
            wallet.pay_creator(request.user, album.creator.user, album.price_credits, "album_purchase",
                               {"album_id": album.id, "album_title": album.title, "creator": album.creator.handle})
        except wallet.InsufficientFunds:
            return Response({"detail": "Saldo insuficiente."}, status=status.HTTP_402_PAYMENT_REQUIRED)
        AlbumPurchase.objects.create(user=request.user, album=album)
        return Response({"purchased": True, "balance": wallet.balance(wallet.user_account(request.user))})


class FeaturedView(APIView):
    """GET /creators/<handle>/featured/ público · PUT /featured/ para la creadora."""

    def get_permissions(self):
        return [IsCreator()] if self.request.method == "PUT" else [permissions.AllowAny()]

    def get(self, request, handle):
        creator = CreatorProfile.objects.filter(handle=handle, user__is_active=True).first()
        if not creator:
            return Response({"detail": "No encontrada."}, status=404)
        rows = (FeaturedVideo.objects.filter(creator=creator, week_start=current_week_start(), video__is_published=True, video__album__isnull=True)
                .select_related("video__creator__user"))
        videos = [r.video for r in rows]
        return Response(VideoSerializer(videos, many=True, context={"request": request}).data)

    @transaction.atomic
    def put(self, request):
        ids = request.data.get("video_ids", [])
        if not isinstance(ids, list) or len(ids) != len(set(ids)):
            raise ValidationError("video_ids debe ser una lista sin repetidos.")
        if len(ids) > settings.FEATURED_MAX:
            raise ValidationError(f"Máximo {settings.FEATURED_MAX} videos destacados.")
        creator = request.user.creator_profile
        videos = {v.id: v for v in Video.objects.filter(creator=creator, is_published=True, album__isnull=True, id__in=ids)}
        if len(videos) != len(ids):
            raise ValidationError("Solo puedes destacar tus propios videos.")
        week = current_week_start()
        FeaturedVideo.objects.filter(creator=creator, week_start=week).delete()
        FeaturedVideo.objects.bulk_create(
            [FeaturedVideo(creator=creator, video=videos[v], position=i + 1, week_start=week) for i, v in enumerate(ids)]
        )
        return Response({"week_start": week, "video_ids": ids})
