from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsCreator

from .models import PayoutAccount


class PayoutSerializer(serializers.Serializer):
    holder_name = serializers.CharField(max_length=80)
    bank_name = serializers.CharField(max_length=60)
    account_number = serializers.RegexField(r"^\d{6,24}$", write_only=True,
                                            error_messages={"invalid": "Solo dígitos, entre 6 y 24."})


def _out(acc):
    return {"holder_name": acc.holder_name, "bank_name": acc.bank_name, "account_masked": acc.masked}


class PayoutAccountView(APIView):
    permission_classes = [IsCreator]

    def get(self, request):
        acc = PayoutAccount.objects.filter(user=request.user).first()
        return Response(_out(acc) if acc else None)

    def put(self, request):
        s = PayoutSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        acc, _ = PayoutAccount.objects.get_or_create(
            user=request.user, defaults={"holder_name": "", "bank_name": "", "account_encrypted": ""})
        acc.holder_name = s.validated_data["holder_name"]
        acc.bank_name = s.validated_data["bank_name"]
        acc.set_account_number(s.validated_data["account_number"])
        acc.save()
        return Response(_out(acc))
