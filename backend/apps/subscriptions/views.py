from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import viewsets

from apps.creators.models import SubscriptionTier
from apps.wallet.services import InsufficientFunds
from core.permissions import IsCreator

from . import services
from .models import Subscription, SubscriptionAccessRequest, SubscriptionInvite


class SubscriptionSerializer(serializers.ModelSerializer):
    tier_name = serializers.CharField(source="tier.name", read_only=True)
    creator = serializers.CharField(source="tier.creator.handle", read_only=True)
    tier = serializers.PrimaryKeyRelatedField(queryset=SubscriptionTier.objects.filter(is_active=True))
    status = serializers.SerializerMethodField()

    class Meta:
        model = Subscription
        fields = ["id", "tier", "tier_name", "creator", "status", "started_at", "current_period_end"]
        read_only_fields = ["status", "started_at", "current_period_end"]

    def get_status(self, obj):
        if obj.status == Subscription.Status.ACTIVE and obj.current_period_end <= timezone.now():
            return "expired"
        return obj.status


class SubscriptionViewSet(viewsets.GenericViewSet, viewsets.mixins.ListModelMixin, viewsets.mixins.CreateModelMixin):
    serializer_class = SubscriptionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Subscription.objects.filter(fan=self.request.user).select_related("tier__creator")

    @action(detail=False, methods=["get"])
    def pending(self, request):
        rows = SubscriptionAccessRequest.objects.filter(user=request.user).select_related("invite__creator", "invite__tier").order_by("-created_at")
        return Response([{
            "id": row.id,
            "creator": row.invite.creator.handle,
            "creator_name": row.invite.creator.display_name,
            "tier_name": row.invite.tier.name,
            "status": row.status,
            "created_at": row.created_at,
        } for row in rows])

    def create(self, request, *args, **kwargs):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        tier = s.validated_data["tier"]
        if tier.creator.user_id == request.user.id:
            raise ValidationError("No puedes suscribirte a tu propio perfil.")
        try:
            sub = services.subscribe(request.user, tier)
        except InsufficientFunds:
            return Response({"detail": "Saldo insuficiente para esta suscripción."}, status=402)
        return Response(self.get_serializer(sub).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        sub = self.get_object()
        if sub.status != Subscription.Status.ACTIVE or sub.current_period_end <= timezone.now():
            return Response({"detail": "Esta membresía ya no está activa."}, status=status.HTTP_400_BAD_REQUEST)
        sub.status = Subscription.Status.CANCELLED
        sub.save(update_fields=["status"])
        return Response(self.get_serializer(sub).data)

    @action(detail=False, methods=["get"], permission_classes=[IsCreator])
    def clients(self, request):
        rows = Subscription.objects.filter(tier__creator=request.user.creator_profile).select_related("fan", "tier").order_by("current_period_end")
        return Response([{
            "id": row.id,
            "username": row.fan.username,
            "tier_name": row.tier.name,
            "status": row.status if row.status != Subscription.Status.ACTIVE or row.current_period_end > timezone.now() else "expired",
            "started_at": row.started_at,
            "current_period_end": row.current_period_end,
        } for row in rows])

    @action(detail=False, methods=["get", "post"], permission_classes=[IsCreator])
    def invites(self, request):
        creator = request.user.creator_profile
        if request.method == "GET":
            rows = SubscriptionInvite.objects.filter(creator=creator).select_related("tier", "used_by", "access_request__subscription").order_by("-created_at")
            return Response([{
                "id": row.id,
                "token": row.token,
                "tier_id": row.tier_id,
                "tier_name": row.tier.name,
                "duration_days": row.duration_days,
                "used": row.used_at is not None,
                "used_at": row.used_at,
                "used_by": row.used_by.username if row.used_by else None,
                "request_status": row.access_request.status if hasattr(row, "access_request") else None,
                "transfer_reference": row.access_request.transfer_reference if hasattr(row, "access_request") else "",
                "current_period_end": row.subscription.current_period_end if row.subscription_id else (row.access_request.subscription.current_period_end if hasattr(row, "access_request") and row.access_request.subscription_id else None),
                "created_at": row.created_at,
            } for row in rows])

        tier = get_object_or_404(SubscriptionTier, pk=request.data.get("tier"), creator=creator, is_active=True)
        try:
            duration_days = int(request.data.get("duration_days", 30))
        except (TypeError, ValueError):
            return Response({"detail": "La duración debe ser un número de días."}, status=status.HTTP_400_BAD_REQUEST)
        if not 1 <= duration_days <= 3650:
            return Response({"detail": "La duración debe ser de 1 a 3650 días."}, status=status.HTTP_400_BAD_REQUEST)
        invite = SubscriptionInvite.objects.create(creator=creator, tier=tier, duration_days=duration_days)
        return Response({"id": invite.id, "token": invite.token, "tier_name": tier.name, "duration_days": invite.duration_days, "used": False}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], permission_classes=[IsCreator])
    def requests(self, request):
        rows = SubscriptionAccessRequest.objects.filter(invite__creator=request.user.creator_profile).select_related("user", "invite__tier", "subscription").order_by("status", "created_at")
        return Response([{
            "id": row.id,
            "username": row.user.username,
            "tier_name": row.invite.tier.name,
            "status": row.status,
            "transfer_reference": row.transfer_reference,
            "created_at": row.created_at,
            "current_period_end": row.subscription.current_period_end if row.subscription_id else None,
        } for row in rows])


class InviteLookupView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        token = request.query_params.get("token", "")
        invite = SubscriptionInvite.objects.select_related("creator", "tier").filter(token=token, used_at__isnull=True, tier__is_active=True).first()
        if not invite:
            return Response({"detail": "Este enlace ya fue usado o no es válido."}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            "creator": invite.creator.display_name,
            "handle": invite.creator.handle,
            "tier": invite.tier.name,
            "duration_days": invite.duration_days,
            "payment_confirmed": True,
            "payment_instructions": invite.creator.invite_payment_instructions,
        })


class InviteDeleteView(APIView):
    permission_classes = [IsCreator]

    def delete(self, request, invite_id):
        invite = get_object_or_404(SubscriptionInvite, pk=invite_id, creator=request.user.creator_profile)
        if invite.used_at:
            return Response({"detail": "No se puede eliminar un enlace que ya fue usado."}, status=status.HTTP_400_BAD_REQUEST)
        invite.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SubscriptionRequestDecisionView(APIView):
    permission_classes = [IsCreator]

    @transaction.atomic
    def post(self, request, request_id):
        decision = request.data.get("decision")
        access_request = get_object_or_404(
            SubscriptionAccessRequest.objects.select_for_update().select_related("invite__tier", "user"),
            pk=request_id,
            invite__creator=request.user.creator_profile,
        )
        if access_request.status != SubscriptionAccessRequest.Status.PENDING:
            return Response({"detail": "Esta solicitud ya fue procesada."}, status=status.HTTP_400_BAD_REQUEST)
        if decision == "reject":
            access_request.status = SubscriptionAccessRequest.Status.REJECTED
            access_request.decided_at = timezone.now()
            access_request.save(update_fields=["status", "decided_at"])
            return Response({"status": access_request.status})
        if decision != "approve":
            return Response({"detail": "Selecciona approve o reject."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            days = int(request.data.get("days", 30))
        except (TypeError, ValueError):
            return Response({"detail": "La duración debe ser un número de días."}, status=status.HTTP_400_BAD_REQUEST)
        if not 1 <= days <= 3650:
            return Response({"detail": "La duración debe ser de 1 a 3650 días."}, status=status.HTTP_400_BAD_REQUEST)

        from apps.accounts.models import User
        User.objects.select_for_update().get(pk=access_request.user_id)
        current = Subscription.objects.filter(
            fan=access_request.user,
            tier=access_request.invite.tier,
            status=Subscription.Status.ACTIVE,
        ).order_by("-current_period_end").first()
        start = max(current.current_period_end, timezone.now()) if current else timezone.now()
        if current:
            current.current_period_end = start + timedelta(days=days)
            current.save(update_fields=["current_period_end"])
            subscription = current
        else:
            subscription = Subscription.objects.create(
                fan=access_request.user,
                tier=access_request.invite.tier,
                current_period_end=start + timedelta(days=days),
            )
        access_request.subscription = subscription
        access_request.status = SubscriptionAccessRequest.Status.APPROVED
        access_request.decided_at = timezone.now()
        access_request.save(update_fields=["subscription", "status", "decided_at"])
        return Response({"status": access_request.status, "current_period_end": subscription.current_period_end})
