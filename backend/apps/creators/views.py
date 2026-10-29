from django.db import transaction
from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from core.permissions import IsCreator, IsOwnerOrReadOnly

from .models import CreatorProfile, SubscriptionTier
from .serializers import CreatorProfileSerializer, TierSerializer
from apps.content.models import ContentView
from apps.content.view_tracking import record_content_view


class CreatorProfileViewSet(viewsets.ModelViewSet):
    queryset = CreatorProfile.objects.select_related("user").prefetch_related("tiers")
    serializer_class = CreatorProfileSerializer
    lookup_field = "handle"
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        record_content_view(ContentView.ContentType.PROFILE, instance, request.user, request.headers.get("X-Viewer-ID", ""))
        instance.refresh_from_db(fields=["view_count"])
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def get_queryset(self):
        queryset = super().get_queryset()
        search = self.request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(display_name__icontains=search)
                | Q(handle__icontains=search)
                | Q(bio__icontains=search)
            )
        return queryset

    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user
        if user.role != "creator":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Solo la administración puede asignar el rol de creadora.")
        if hasattr(user, "creator_profile"):
            from rest_framework.exceptions import ValidationError
            raise ValidationError("Ya tienes un perfil de creadora.")
        serializer.save(user=user)

    @action(detail=False, methods=["get"], permission_classes=[IsCreator])
    def me(self, request):
        return Response(self.get_serializer(request.user.creator_profile).data)


class TierViewSet(viewsets.ModelViewSet):
    serializer_class = TierSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]

    def get_queryset(self):
        qs = SubscriptionTier.objects.select_related("creator__user")
        handle = self.request.query_params.get("creator")
        return qs.filter(creator__handle=handle, is_active=True) if handle else qs.none()

    def perform_create(self, serializer):
        if not hasattr(self.request.user, "creator_profile"):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Crea tu perfil de creadora primero.")
        serializer.save(creator=self.request.user.creator_profile)

    def perform_destroy(self, instance):
        # Preserve historical subscriptions and invite references to this tier.
        instance.is_active = False
        instance.save(update_fields=["is_active"])
