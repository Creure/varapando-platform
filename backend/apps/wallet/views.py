import uuid

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Prefetch, Sum
from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import BasePermission

from apps.creators.models import CreatorProfile
from apps.payments.lustify import configured as lustify_configured
from apps.payments.models import CardCheckout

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
        try:
            page = max(1, int(request.query_params.get("page", "1")))
        except (TypeError, ValueError):
            return Response({"detail": "La página no es válida."}, status=400)
        page_size = 30
        account_entries = Entry.objects.filter(account=acc).select_related("transaction").prefetch_related(
            Prefetch("transaction__entries", queryset=Entry.objects.select_related("account__owner"))
        ).order_by("-created_at", "-id")
        total_entries = account_entries.count()
        entries = account_entries[(page - 1) * page_size:page * page_size]

        def account_label(account):
            return f"@{account.owner.username}" if account.owner_id else account.get_kind_display()

        movement_entries = []
        for entry in entries:
            other_entries = [leg for leg in entry.transaction.entries.all() if leg.id != entry.id]
            metadata = entry.transaction.metadata or {}
            if entry.amount > 0 and entry.transaction.kind == Transaction.Kind.PURCHASE:
                source = "Recarga con Lustify" if metadata.get("provider") == "lustify" else "Recarga"
                destination = "Tu monedero"
            else:
                source = ", ".join(account_label(leg.account) for leg in other_entries if leg.amount < 0) or "Tu monedero"
                destination = ", ".join(account_label(leg.account) for leg in other_entries if leg.amount > 0) or "Tu monedero"
            movement_entries.append({
                "id": entry.id,
                "amount": entry.amount,
                "kind": entry.transaction.kind,
                "created_at": entry.created_at,
                "metadata": metadata,
                "source": source,
                "destination": destination,
            })
        data = {
            "balance": services.balance(acc),
            "card_payments_enabled": request.user.role == "fan" and lustify_configured(),
            "credit_price_usd": str(settings.WALLET["CREDIT_BUY_USD"]),
            "entries": movement_entries,
            "entries_page": page,
            "entries_page_size": page_size,
            "entries_count": total_entries,
            "entries_total_pages": (total_entries + page_size - 1) // page_size,
        }
        if request.user.role == "fan":
            checkouts = CardCheckout.objects.filter(user=request.user).select_related(
                "credited_transaction"
            ).order_by("-created_at")[:30]
            data["payment_checkouts"] = [{
                "id": str(checkout.pk),
                "status": checkout.status,
                "credits": checkout.credits,
                "amount_minor": checkout.amount_minor,
                "currency": checkout.currency,
                "coins_credited": checkout.credited_transaction_id is not None,
                "transaction_id": str(checkout.credited_transaction_id) if checkout.credited_transaction_id else None,
                "created_at": checkout.created_at,
                "paid_at": checkout.paid_at,
            } for checkout in checkouts]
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
        if request.user.role != "fan":
            return Response({"detail": "Solo las cuentas fan pueden enviar propinas."}, status=403)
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


class AdminTransactionHistoryView(APIView):
    permission_classes = [IsWalletAdmin]

    def get(self, request):
        try:
            page = max(1, int(request.query_params.get("page", "1")))
            page_size = min(100, max(1, int(request.query_params.get("page_size", "50"))))
        except (TypeError, ValueError):
            return Response({"detail": "La página o el límite no son válidos."}, status=400)

        transactions = Transaction.objects.prefetch_related(
            Prefetch("entries", queryset=Entry.objects.select_related("account__owner"))
        ).order_by("-created_at", "-id")
        count = transactions.count()
        rows = transactions[(page - 1) * page_size:page * page_size]

        def account_label(account):
            if account.owner_id:
                return f"@{account.owner.username}"
            return account.get_kind_display()

        def describe(transaction):
            metadata = transaction.metadata or {}
            for key, label in (("video_title", "Video"), ("photo_title", "Foto"), ("album_title", "Álbum")):
                if metadata.get(key):
                    return f"{label}: {metadata[key]}"
            if transaction.kind == Transaction.Kind.PURCHASE:
                return "Recarga de monedas" + (" con Lustify" if metadata.get("provider") == "lustify" else "")
            if metadata.get("action") == "manual_balance_adjustment":
                return metadata.get("reason") or "Ajuste manual"
            if transaction.kind == Transaction.Kind.SUBSCRIPTION:
                return f"Membresía {metadata['tier']}" if metadata.get("tier") else "Membresía"
            if transaction.kind == Transaction.Kind.TIP and metadata.get("creator"):
                return f"Propina para @{metadata['creator']}"
            if metadata.get("creator"):
                return f"Para @{metadata['creator']}"
            return transaction.get_kind_display()

        results = []
        for tx in rows:
            entries = list(tx.entries.all())
            results.append({
                "id": str(tx.id),
                "kind": tx.kind,
                "kind_label": tx.get_kind_display(),
                "description": describe(tx),
                "amount": sum(entry.amount for entry in entries if entry.amount > 0),
                "payment_amount_minor": (tx.metadata or {}).get("amount_minor"),
                "payment_currency": (tx.metadata or {}).get("currency"),
                "from": [{"label": account_label(entry.account), "amount": abs(entry.amount)}
                         for entry in entries if entry.amount < 0],
                "to": [{"label": account_label(entry.account), "amount": entry.amount}
                       for entry in entries if entry.amount > 0],
                "created_at": tx.created_at,
            })

        return Response({
            "count": count,
            "page": page,
            "page_size": page_size,
            "total_pages": (count + page_size - 1) // page_size,
            "results": results,
        })


class AdminCardCheckoutHistoryView(APIView):
    """Lustify payment status reconciled with the actual wallet credit ledger."""
    permission_classes = [IsWalletAdmin]

    def get(self, request):
        try:
            page = max(1, int(request.query_params.get("page", "1")))
            page_size = min(100, max(1, int(request.query_params.get("page_size", "50"))))
        except (TypeError, ValueError):
            return Response({"detail": "La página o el límite no son válidos."}, status=400)

        checkouts = CardCheckout.objects.select_related("user", "credited_transaction").order_by(
            "-created_at", "-id"
        )
        count = checkouts.count()
        rows = checkouts[(page - 1) * page_size:page * page_size]
        transaction_ids = [row.credited_transaction_id for row in rows if row.credited_transaction_id]
        credit_by_transaction = {}
        if transaction_ids:
            credited_entries = Entry.objects.filter(
                transaction_id__in=transaction_ids,
                account__owner__isnull=False,
                amount__gt=0,
            ).values_list("transaction_id", "account__owner_id", "amount")
            for transaction_id, user_id, amount in credited_entries:
                credit_by_transaction.setdefault((transaction_id, user_id), 0)
                credit_by_transaction[(transaction_id, user_id)] += amount

        results = []
        for checkout in rows:
            coins_credited = credit_by_transaction.get(
                (checkout.credited_transaction_id, checkout.user_id), 0
            ) if checkout.credited_transaction_id else 0
            results.append({
                "id": str(checkout.pk),
                "username": checkout.user.username,
                "provider_link_id": checkout.provider_link_id,
                "status": checkout.status,
                "credits_expected": checkout.credits,
                "coins_credited": coins_credited,
                "credit_matches_expected": (
                    coins_credited == checkout.credits
                    if checkout.status == CardCheckout.Status.PAID else None
                ),
                "amount_minor": checkout.amount_minor,
                "currency": checkout.currency,
                "transaction_id": str(checkout.credited_transaction_id) if checkout.credited_transaction_id else None,
                "created_at": checkout.created_at,
                "paid_at": checkout.paid_at,
            })

        return Response({
            "count": count,
            "page": page,
            "page_size": page_size,
            "total_pages": (count + page_size - 1) // page_size,
            "results": results,
        })
