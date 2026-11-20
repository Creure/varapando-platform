from django.db import IntegrityError, transaction
from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from core.permissions import IsCreator, IsOwnerOrReadOnly

from .models import CreatorAppointment, CreatorProfile, SubscriptionTier
from .serializers import CreatorAppointmentSerializer, CreatorProfileSerializer, TierSerializer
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
        queryset = queryset.filter(user__is_active=True)
        if self.action == "list":
            queryset = queryset.exclude(
                Q(handle__iexact="totalvirales")
                | Q(handle__iexact="total-virales")
                | Q(display_name__iexact="totalvirales")
                | Q(display_name__iexact="total virales")
                | Q(user__username__iexact="totalvirales")
            )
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
        return qs.filter(creator__handle=handle, is_active=True, creator__user__is_active=True) if handle else qs.none()

    def perform_create(self, serializer):
        if not hasattr(self.request.user, "creator_profile"):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Crea tu perfil de creadora primero.")
        serializer.save(creator=self.request.user.creator_profile)

    def perform_destroy(self, instance):
        # Preserve historical subscriptions and invite references to this tier.
        instance.is_active = False
        instance.save(update_fields=["is_active"])


class CreatorAppointmentViewSet(viewsets.ModelViewSet):
    serializer_class = CreatorAppointmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        user = self.request.user
        qs = CreatorAppointment.objects.select_related("creator", "creator__user", "fan")
        mode = self.request.query_params.get("mode")
        if mode == "creator" and hasattr(user, "creator_profile"):
            return qs.filter(creator=user.creator_profile)
        if self.kwargs.get("pk") and hasattr(user, "creator_profile"):
            return qs.filter(Q(fan=user) | Q(creator=user.creator_profile)).distinct()
        return qs.filter(fan=user)

    def perform_create(self, serializer):
        try:
            with transaction.atomic():
                serializer.save(fan=self.request.user)
        except IntegrityError:
            from rest_framework.exceptions import ValidationError
            raise ValidationError({"starts_at": "Ese horario acaba de ser reservado. Elige otra hora."})

    def partial_update(self, request, *args, **kwargs):
        appointment = self.get_object()
        next_status = request.data.get("status")
        if next_status not in (CreatorAppointment.Status.CONFIRMED, CreatorAppointment.Status.CANCELLED):
            return Response({"detail": "Estado de cita no válido."}, status=status.HTTP_400_BAD_REQUEST)
        is_creator = hasattr(request.user, "creator_profile") and appointment.creator_id == request.user.creator_profile.id
        is_fan = appointment.fan_id == request.user.id
        if next_status == CreatorAppointment.Status.CONFIRMED and not is_creator:
            return Response({"detail": "Solo la creadora puede confirmar la cita."}, status=status.HTTP_403_FORBIDDEN)
        if next_status == CreatorAppointment.Status.CANCELLED and not (is_creator or is_fan):
            return Response({"detail": "No puedes cancelar esta cita."}, status=status.HTTP_403_FORBIDDEN)
        if appointment.status == CreatorAppointment.Status.CANCELLED:
            return Response({"detail": "La cita ya está cancelada."}, status=status.HTTP_400_BAD_REQUEST)
        appointment.status = next_status
        appointment.save(update_fields=["status"])
        return Response(self.get_serializer(appointment).data)
