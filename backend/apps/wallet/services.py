from django.conf import settings
from django.db import transaction
from django.db.models import Sum

from .models import Account, Entry, Transaction


class InsufficientFunds(Exception):
    pass


def user_account(user) -> Account:
    return Account.objects.get_or_create(owner=user, defaults={"kind": Account.Kind.USER})[0]


def system_account(kind: str) -> Account:
    return Account.objects.get_or_create(owner=None, kind=kind)[0]


def balance(account: Account) -> int:
    return Entry.objects.filter(account=account).aggregate(s=Sum("amount"))["s"] or 0


def split_fee(amount: int) -> tuple[int, int]:
    """Devuelve (neto para la creadora, comisión de la plataforma)."""
    fee = amount * settings.WALLET["PLATFORM_FEE_PERCENT"] // 100
    return amount - fee, fee


@transaction.atomic
def post(kind: str, legs: list[tuple[Account, int]], reference: str = "", metadata: dict | None = None) -> Transaction:
    if sum(a for _, a in legs) != 0:
        raise ValueError("Una transacción debe sumar cero.")
    ids = sorted({acc.pk for acc, _ in legs})
    list(Account.objects.select_for_update().filter(pk__in=ids).order_by("pk"))  # bloqueo ordenado
    for acc, amt in legs:
        if amt < 0 and acc.kind == Account.Kind.USER and balance(acc) + amt < 0:
            raise InsufficientFunds("Saldo insuficiente.")
    tx = Transaction.objects.create(kind=kind, reference=reference, metadata=metadata or {})
    Entry.objects.bulk_create([Entry(transaction=tx, account=acc, amount=amt) for acc, amt in legs if amt])
    return tx


def credit_purchase(user, credits: int, reference: str = "", metadata: dict | None = None) -> Transaction:
    """Se llama desde el webhook del procesador de pagos (fase 2) cuando el cobro se confirma."""
    return post(
        Transaction.Kind.PURCHASE,
        [(system_account(Account.Kind.PLATFORM_FLOAT), -credits), (user_account(user), credits)],
        reference,
        metadata,
    )


def pay_creator(fan, creator_user, amount: int, kind: str, metadata: dict | None = None) -> Transaction:
    net, fee = split_fee(amount)
    return post(
        kind,
        [
            (user_account(fan), -amount),
            (user_account(creator_user), net),
            (system_account(Account.Kind.PLATFORM_REVENUE), fee),
        ],
        metadata=metadata,
    )
