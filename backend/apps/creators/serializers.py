from rest_framework import serializers
from django.utils import timezone

from .models import CreatorProfile, SubscriptionTier
from .validators import validate_theme


class TierSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionTier
        fields = ["id", "name", "description", "price_credits", "is_active", "position"]


class CreatorProfileSerializer(serializers.ModelSerializer):
    tiers = serializers.SerializerMethodField()
    subscriber_count = serializers.SerializerMethodField()
    theme = serializers.JSONField(validators=[validate_theme], required=False)
    invite_payment_instructions = serializers.CharField(required=False, max_length=1000, allow_blank=True)

    class Meta:
        model = CreatorProfile
        fields = ["id", "handle", "display_name", "bio", "avatar", "banner", "theme", "default_video_visibility", "default_video_price_credits", "invite_payment_instructions", "is_verified", "tiers", "subscriber_count", "view_count"]
        read_only_fields = ["id", "is_verified", "view_count"]

    def validate_theme(self, value):
        # Un PATCH parcial se mezcla con el tema actual.
        if self.instance:
            return {**self.instance.theme, **value}
        return value

    def get_tiers(self, obj):
        return TierSerializer(obj.tiers.filter(is_active=True), many=True).data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if not request or not request.user.is_authenticated or request.user.pk != instance.user_id:
            data["invite_payment_instructions"] = ""
        return data

    def get_subscriber_count(self, obj):
        return obj.tiers.filter(
            subscriptions__status="active",
            subscriptions__current_period_end__gt=timezone.now(),
        ).values("subscriptions__fan_id").distinct().count()
