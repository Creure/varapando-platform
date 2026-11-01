from rest_framework import serializers
from django.utils import timezone

from .models import CreatorAppointment, CreatorProfile, SubscriptionTier
from .validators import validate_theme


class TierSerializer(serializers.ModelSerializer):
    duration_days = serializers.ChoiceField(choices=[30, 90, 180, 360], required=False)

    class Meta:
        model = SubscriptionTier
        fields = ["id", "name", "description", "price_credits", "duration_days", "is_active", "position"]


class CreatorProfileSerializer(serializers.ModelSerializer):
    tiers = serializers.SerializerMethodField()
    promotions_enabled = serializers.BooleanField(source="user.promotions_enabled", read_only=True)
    theme = serializers.JSONField(validators=[validate_theme], required=False)
    banner_position_x = serializers.IntegerField(min_value=0, max_value=100, required=False)
    banner_position_y = serializers.IntegerField(min_value=0, max_value=100, required=False)

    class Meta:
        model = CreatorProfile
        fields = ["id", "handle", "display_name", "bio", "avatar", "banner", "banner_position_x", "banner_position_y", "theme", "default_video_visibility", "default_video_price_credits", "is_verified", "tiers", "view_count", "booking_enabled", "booking_whatsapp", "promotions_enabled"]
        read_only_fields = ["id", "is_verified", "view_count"]

    def validate_theme(self, value):
        # Un PATCH parcial se mezcla con el tema actual.
        if self.instance:
            return {**self.instance.theme, **value}
        return value

    def validate_booking_whatsapp(self, value):
        import re
        digits = re.sub(r"\D", "", value or "")
        if self.initial_data.get("booking_enabled", getattr(self.instance, "booking_enabled", False)) and not 8 <= len(digits) <= 15:
            raise serializers.ValidationError("Ingresa el WhatsApp con código de país, entre 8 y 15 dígitos.")
        return digits

    def validate(self, attrs):
        enabled = attrs.get("booking_enabled", getattr(self.instance, "booking_enabled", False))
        whatsapp = attrs.get("booking_whatsapp", getattr(self.instance, "booking_whatsapp", ""))
        if enabled and not 8 <= len(whatsapp) <= 15:
            raise serializers.ValidationError({"booking_whatsapp": "Ingresa el WhatsApp con código de país, entre 8 y 15 dígitos."})
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not instance.booking_enabled:
            data["booking_whatsapp"] = ""
        return data

    def get_tiers(self, obj):
        return TierSerializer(obj.tiers.filter(is_active=True), many=True).data

class CreatorAppointmentSerializer(serializers.ModelSerializer):
    creator = serializers.SlugRelatedField(slug_field="handle", queryset=CreatorProfile.objects.all())
    creator_name = serializers.CharField(source="creator.display_name", read_only=True)
    creator_whatsapp = serializers.CharField(source="creator.booking_whatsapp", read_only=True)
    fan_name = serializers.CharField(source="fan.username", read_only=True)

    class Meta:
        model = CreatorAppointment
        fields = ["id", "creator", "creator_name", "creator_whatsapp", "fan_name", "starts_at", "note", "status", "created_at"]
        read_only_fields = ["id", "creator_name", "creator_whatsapp", "fan_name", "status", "created_at"]

    def validate(self, attrs):
        from datetime import timedelta
        from rest_framework.exceptions import ValidationError
        from django.utils import timezone
        if self.context["request"].user.role != "fan":
            raise ValidationError({"creator": "Solo las cuentas fan pueden reservar citas."})
        creator = attrs["creator"]
        starts_at = attrs["starts_at"]
        if not creator.booking_enabled or not creator.booking_whatsapp:
            raise ValidationError({"creator": "Esta creadora no tiene las citas habilitadas."})
        if creator.user_id == self.context["request"].user.id:
            raise ValidationError({"creator": "No puedes reservar una cita contigo misma."})
        if starts_at <= timezone.now() or starts_at > timezone.now() + timedelta(days=90):
            raise ValidationError({"starts_at": "Elige una fecha futura dentro de los próximos 90 días."})
        if CreatorAppointment.objects.filter(creator=creator, starts_at=starts_at, status__in=["pending", "confirmed"]).exists():
            raise ValidationError({"starts_at": "Ese horario ya está reservado. Elige otra hora."})
        return attrs
