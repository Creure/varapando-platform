from datetime import date

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils.text import slugify
from django.utils import timezone
from rest_framework import serializers

from .models import User
from apps.subscriptions.models import SubscriptionAccessRequest, SubscriptionInvite


class UserSerializer(serializers.ModelSerializer):
    handle = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "role", "is_age_verified", "handle"]

    def get_handle(self, obj):
        profile = getattr(obj, "creator_profile", None)
        return profile.handle if profile else None

    def get_role(self, obj):
        return User.Role.ADMIN if obj.is_superuser else obj.role


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    birth_date = serializers.DateField()
    invite = serializers.CharField(write_only=True, required=False, allow_blank=True)
    transfer_reference = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=120)

    class Meta:
        model = User
        fields = ["username", "email", "password", "birth_date", "invite", "transfer_reference"]

    def validate_invite(self, value):
        if not value:
            return None
        invite = SubscriptionInvite.objects.filter(token=value, used_at__isnull=True, tier__is_active=True).first()
        if not invite:
            raise serializers.ValidationError("Este enlace ya fue usado o no es válido.")
        return invite

    def validate_birth_date(self, value):
        today = date.today()
        age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
        if age < settings.MIN_AGE:
            raise serializers.ValidationError(f"Debes tener al menos {settings.MIN_AGE} años.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        invite = validated_data.pop("invite", None)
        transfer_reference = validated_data.pop("transfer_reference", "")
        if not invite:
            return User.objects.create_user(**validated_data)
        with transaction.atomic():
            invite = SubscriptionInvite.objects.select_for_update().select_related("tier").get(pk=invite.pk)
            if invite.used_at or not invite.tier.is_active:
                raise serializers.ValidationError({"invite": "Este enlace ya fue usado o no es válido."})
            user = User.objects.create_user(**validated_data)
            SubscriptionAccessRequest.objects.create(invite=invite, user=user, transfer_reference=transfer_reference)
            invite.used_at = timezone.now()
            invite.used_by = user
            invite.save(update_fields=["used_at", "used_by"])
            return user


class ManagedUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "role", "is_active", "date_joined"]
        read_only_fields = ["id", "username", "date_joined"]


class AdminCreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    role = serializers.ChoiceField(choices=User.Role.choices)

    class Meta:
        model = User
        fields = ["username", "email", "password", "role"]

    def validate_password(self, value):
        validate_password(value)
        return value

    @transaction.atomic
    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        if user.role == User.Role.CREATOR:
            from apps.creators.models import CreatorProfile

            base_handle = slugify(user.username)[:30] or f"creator-{user.pk}"
            handle = base_handle
            suffix = 2
            while CreatorProfile.objects.filter(handle=handle).exists():
                tail = f"-{suffix}"
                handle = f"{base_handle[:30 - len(tail)]}{tail}"
                suffix += 1
            CreatorProfile.objects.create(
                user=user,
                handle=handle,
                display_name=user.username[:60],
            )
        return user
