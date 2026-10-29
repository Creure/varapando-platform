from django.conf import settings
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.creators.models import CreatorProfile

from . import services
from .models import Entry


class WalletView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        acc = services.user_account(request.user)
        entries = Entry.objects.filter(account=acc).select_related("transaction")[:30]
        return Response({
            "balance": services.balance(acc),
            "entries": [
                {"id": e.id, "amount": e.amount, "kind": e.transaction.kind,
                 "created_at": e.created_at, "metadata": e.transaction.metadata}
                for e in entries
            ],
        })


class TipSerializer(serializers.Serializer):
    handle = serializers.SlugField()
    amount = serializers.IntegerField(min_value=1)


class TipView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        s = TipSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            creator = CreatorProfile.objects.select_related("user").get(handle=s.validated_data["handle"])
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
        if not settings.DEBUG:
            return Response(status=404)
        services.credit_purchase(request.user, int(request.data.get("amount", 1000)), "dev-topup")
        return Response({"balance": services.balance(services.user_account(request.user))})
