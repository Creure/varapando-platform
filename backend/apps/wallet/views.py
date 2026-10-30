import mimetypes
import uuid

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import BasePermission

from apps.creators.models import CreatorProfile
from apps.payments.lustify import configured as lustify_configured

from . import services
from .models import Account, Entry, PlatformBankDetails, RechargeRequest, Transaction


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


class BankDetailsSerializer(serializers.Serializer):
    bank_name = serializers.CharField(max_length=80)
    holder_name = serializers.CharField(max_length=120)
    account_type = serializers.CharField(max_length=40, required=False, allow_blank=True)
    account_number = serializers.CharField(max_length=40, trim_whitespace=True)
    instructions = serializers.CharField(max_length=300, required=False, allow_blank=True)

    def validate_account_number(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Escribe el número de cuenta o teléfono de transferencia.")
        return value


def bank_details_output(details):
    if details is None:
        return None
    return {
        "bank_name": details.bank_name,
        "holder_name": details.holder_name,
        "account_type": details.account_type,
        "account_number": details.account_number,
        "instructions": details.instructions,
        "updated_at": details.updated_at,
    }


class PlatformBankDetailsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(bank_details_output(PlatformBankDetails.objects.order_by("id").first()))

    def put(self, request):
        self.permission_classes = [IsWalletAdmin]
        self.check_permissions(request)
        serializer = BankDetailsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        details = PlatformBankDetails.objects.order_by("id").first() or PlatformBankDetails()
        details.bank_name = values["bank_name"]
        details.holder_name = values["holder_name"]
        details.account_type = values.get("account_type", "")
        details.instructions = values.get("instructions", "")
        details.set_account_number(values["account_number"])
        details.save()
        return Response(bank_details_output(details))

    def delete(self, request):
        self.permission_classes = [IsWalletAdmin]
        self.check_permissions(request)
        PlatformBankDetails.objects.all().delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class RechargeRequestSerializer(serializers.ModelSerializer):
    receipt_url = serializers.SerializerMethodField()
    username = serializers.CharField(source="user.username", read_only=True)
    reviewer = serializers.CharField(source="reviewed_by.username", read_only=True, default=None)

    class Meta:
        model = RechargeRequest
        fields = ["id", "username", "credits", "receipt", "receipt_url", "transfer_reference", "note", "status", "review_note", "reviewer", "created_at", "reviewed_at"]
        read_only_fields = ["id", "username", "receipt_url", "status", "review_note", "reviewer", "created_at", "reviewed_at"]
        extra_kwargs = {"receipt": {"write_only": True}}

    def get_receipt_url(self, obj):
        return f"/api/wallet/recharges/{obj.pk}/receipt/"

    def validate_credits(self, value):
        if not 1 <= value <= 1_000_000_000:
            raise serializers.ValidationError("El monto debe ser de 1 a 1,000,000,000 monedas.")
        return value

    def validate_receipt(self, image):
        if image.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("La captura no puede superar 5 MB.")
        if getattr(image, "content_type", "") not in ("image/jpeg", "image/png", "image/webp"):
            raise serializers.ValidationError("Sube una captura JPG, PNG o WebP.")
        return image


class RechargeRequestsView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        if request.user.role == "creator":
            return Response({"detail": "Los creadores no tienen solicitudes de recarga."}, status=403)
        qs = RechargeRequest.objects.filter(user=request.user).select_related("user", "reviewed_by")
        return Response(RechargeRequestSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        if request.user.role == "creator":
            return Response({"detail": "La cuenta de creador recibe ingresos; no puede solicitar recargas."}, status=403)
        serializer = RechargeRequestSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class RechargeReceiptView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, request_id):
        row = get_object_or_404(RechargeRequest.objects.select_related("user"), pk=request_id)
        is_admin = request.user.is_superuser or request.user.role == "admin"
        if row.user_id != request.user.id and not is_admin:
            return Response({"detail": "No puedes ver este comprobante."}, status=status.HTTP_403_FORBIDDEN)
        try:
            response = FileResponse(row.receipt.open("rb"), content_type=mimetypes.guess_type(row.receipt.name)[0] or "application/octet-stream")
        except FileNotFoundError:
            return Response({"detail": "El comprobante no está disponible."}, status=status.HTTP_404_NOT_FOUND)
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class AdminRechargeRequestsView(APIView):
    permission_classes = [IsWalletAdmin]

    def get(self, request):
        rows = RechargeRequest.objects.select_related("user", "reviewed_by").all()[:200]
        return Response(RechargeRequestSerializer(rows, many=True, context={"request": request}).data)


class AdminReviewRechargeView(APIView):
    permission_classes = [IsWalletAdmin]

    @transaction.atomic
    def post(self, request, request_id):
        row = get_object_or_404(RechargeRequest.objects.select_for_update(), pk=request_id)
        if row.status != RechargeRequest.Status.PENDING:
            return Response({"detail": "Esta solicitud ya fue revisada."}, status=status.HTTP_400_BAD_REQUEST)
        decision = request.data.get("decision")
        if decision not in ("approve", "reject"):
            raise ValidationError({"decision": "Elige approve o reject."})
        if decision == "approve" and row.user.role == "creator":
            return Response({"detail": "Las cuentas de creador no pueden recibir recargas."}, status=status.HTTP_400_BAD_REQUEST)
        row.review_note = str(request.data.get("review_note", "")).strip()[:300]
        row.reviewed_by = request.user
        row.reviewed_at = timezone.now()
        if decision == "approve":
            row.transaction = services.credit_purchase(
                row.user,
                row.credits,
                reference=f"recharge:{row.pk}",
                metadata={"action": "approved_recharge", "recharge_id": str(row.pk), "reviewer": request.user.username},
            )
            row.status = RechargeRequest.Status.APPROVED
        else:
            row.status = RechargeRequest.Status.REJECTED
        row.save(update_fields=["status", "review_note", "reviewed_by", "reviewed_at", "transaction"])
        return Response(RechargeRequestSerializer(row, context={"request": request}).data)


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
