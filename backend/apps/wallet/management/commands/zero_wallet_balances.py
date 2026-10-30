from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.wallet.models import Account, Transaction
from apps.wallet.services import balance, post


class Command(BaseCommand):
    help = "Zero all wallet account balances while keeping a balanced audit entry."

    @transaction.atomic
    def handle(self, *args, **options):
        accounts = list(Account.objects.select_for_update().order_by("pk"))
        balances = [(account, balance(account)) for account in accounts]
        total = sum(amount for _, amount in balances)
        if total != 0:
            raise CommandError(f"Wallet ledger is not balanced (net {total}); no changes were made.")

        legs = [(account, -amount) for account, amount in balances if amount]
        tx = post(
            Transaction.Kind.ADJUSTMENT,
            legs,
            reference="admin-financial-zero",
            metadata={
                "action": "financial_reset",
                "reason": "Reset all wallet account balances to zero.",
                "accounts_zeroed": len(legs),
            },
        )
        self.stdout.write(self.style.SUCCESS(
            f"Financial reset recorded as {tx.pk}; {len(legs)} accounts set to zero."
        ))
