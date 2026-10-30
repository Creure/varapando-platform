from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.wallet import services as wallet

from .models import Subscription


def is_subscribed(user, creator) -> bool:
    if not user.is_authenticated or not creator.user.is_active:
        return False
    return Subscription.objects.filter(
        fan=user, tier__creator=creator, status__in=[Subscription.Status.ACTIVE, Subscription.Status.CANCELLED], current_period_end__gt=timezone.now()
    ).exists()


@transaction.atomic
def subscribe(fan, tier) -> Subscription:
    if not tier.creator.user.is_active:
        raise ValueError("Este canal no está disponible.")
    wallet.pay_creator(fan, tier.creator.user, tier.price_credits, "subscription",
                       {"creator": tier.creator.handle, "tier": tier.name, "duration_days": tier.duration_days})
    days = tier.duration_days
    return Subscription.objects.create(fan=fan, tier=tier, current_period_end=timezone.now() + timedelta(days=days))
