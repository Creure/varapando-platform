import uuid

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import BasePermission

from apps.creators.models import CreatorProfile
from apps.payments.lustify import configured as lustify_configured

from . import services
from .models import Account, Entry, Transaction


class WalletView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        is_admin = request.user.is_superuser or request.user.role == "admin"
        acc = services.system_account(Account.Kind.PLATFORM_REVENUE) if is_admin else services.user_account(request.user)
        reset_at = Transaction.objects.filter(
            kind=Transaction.Kind.ADJUSTMENT,
            metadata__action="financial_reset",
        ).order_by("-created_at").values_list("created_at", flat=True).first()
        account_entries = Entry.objects.filter(account=acc).select_related("transaction")
        if reset_at:
            account_entries = account_entries.filter(transaction__created_at__gt=reset_at).exclude(
                transaction__metadata__action="financial_reset"
            )
        entries = account_entries[:30]
        data = {
            "balance": services.balance(acc),
            "card_payments_enabled": request.user.role == "fan" and lustify_configured(),
            "credit_price_usd": str(settings.WALLET["CREDIT_BUY_USD"]),
            "entries": [
                {"id": e.id, "amount": e.amount, "kind": e.transaction.kind,
                 "created_at": e.created_at, "metadata": e.transaction.metadata}
                for e in entries
            ],
        }
        if request.user.role == "creator":
            earnings = Entry.objects.filter(
                account=acc,
                amount__gt=0,
                transaction__kind__in=["subscription", "video_purchase", "photo_purchase", "album_purchase", "tip"],
            )
            if reset_at:
                earnings = earnings.filter(transaction__created_at__gt=reset_at)
            earnings = earnings.values("transaction__kind").annotate(total=Sum("amount"))
            by_kind = {row["transaction__kind"]: row["total"] for row in earnings}
            data["creator_earnings"] = {"total": sum(by_kind.values()), "by_kind": by_kind}
        return Response(data)


class TipSerializer(serializers.Serializer):
    handle = serializers.SlugField()
    amount = serializers.IntegerField(min_value=1)


class TipView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        s = TipSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            creator = CreatorProfile.objects.select_related("user").get(handle=s.validated_data["handle"], user__is_active=True)
        except CreatorProfile.DoesNotExist:
            return Response({"detail": "Creadora no encontrada."}, status=404)
        try:
            services.pay_creator(request.user, creator.user, s.validated_data["amount"], "tip",
                                 {"creator": creator.handle})
        except services.InsufficientFunds:
            return Response({"detail": "Saldo insuficiente."}, status=402)
        return Response({"balance": services.balance(services.user_account(request.user))})


class DevTopUpView(APIView):
    """Solo con DEBUG=True: regala créditos para poder probar. Se reemplaza por el procesador de pagos."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.role == "creator":
            return Response({"detail": "La cuenta de creador recibe ingresos; no necesita recargar saldo."}, status=403)
        if not settings.DEBUG:
            return Response(status=404)
        services.credit_purchase(request.user, int(request.data.get("amount", 1000)), "dev-topup")
        return Response({"balance": services.balance(services.user_account(request.user))})


class IsWalletAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and (user.is_superuser or user.role == "admin"))


class AdminBalanceAdjustmentSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    direction = serializers.ChoiceField(choices=[("add", "Agregar"), ("remove", "Quitar")])
    amount = serializers.IntegerField(min_value=1, max_value=1_000_000_000)
    reason = serializers.CharField(max_length=300, trim_whitespace=True)

    def validate_reason(self, value):
        if not value.strip():
            raise serializers.ValidationError("Documenta el motivo del ajuste.")
        return value.strip()


class AdminBalanceAdjustmentView(APIView):
    permission_classes = [IsWalletAdmin]

    @transaction.atomic
    def post(self, request):
        serializer = AdminBalanceAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        User = get_user_model()
        user = get_object_or_404(User, username=data["username"])
        amount = data["amount"]
        user_acc = services.user_account(user)
        float_acc = services.system_account(Account.Kind.PLATFORM_FLOAT)
        if data["direction"] == "add":
            legs = [(float_acc, -amount), (user_acc, amount)]
        else:
            legs = [(user_acc, -amount), (float_acc, amount)]
        try:
            services.post(
                Transaction.Kind.ADJUSTMENT,
                legs,
                reference=f"admin-adjustment:{uuid.uuid4()}",
                metadata={"action": "manual_balance_adjustment", "actor_id": request.user.id,
                          "actor_username": request.user.username, "target_user_id": user.id,
                          "target_username": user.username, "direction": data["direction"],
                          "amount": amount, "reason": data["reason"]},
            )
        except services.InsufficientFunds:
            return Response({"detail": "El usuario no tiene saldo suficiente para quitar ese monto."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"username": user.username, "balance": services.balance(user_acc)})


class AdminBalanceAuditView(APIView):
    permission_classes = [IsWalletAdmin]

    def get(self, request):
        reset_at = Transaction.objects.filter(
            kind=Transaction.Kind.ADJUSTMENT,
            metadata__action="financial_reset",
        ).order_by("-created_at").values_list("created_at", flat=True).first()
        rows = Entry.objects.filter(
            transaction__kind=Transaction.Kind.ADJUSTMENT,
            transaction__metadata__action="manual_balance_adjustment",
            account__owner__isnull=False,
        ).select_related("account__owner", "transaction").order_by("-created_at")
        if reset_at:
            rows = rows.filter(transaction__created_at__gt=reset_at)
        rows = rows[:100]
        return Response([{
            "username": entry.account.owner.username,
            "amount": entry.amount,
            "metadata": entry.transaction.metadata,
            "created_at": entry.created_at,
        } for entry in rows])
