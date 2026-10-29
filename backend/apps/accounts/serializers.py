from datetime import date, timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils.text import slugify
from django.utils import timezone
from django.urls import reverse
from urllib.parse import urlencode
from rest_framework import serializers

from .models import User
from apps.subscriptions.models import Subscription, SubscriptionInvite


class UserSerializer(serializers.ModelSerializer):
    handle = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    profile_image = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "role", "is_age_verified", "handle", "profile_image"]

    def get_handle(self, obj):
        profile = getattr(obj, "creator_profile", None)
        return profile.handle if profile else None

    def get_role(self, obj):
        return User.Role.ADMIN if obj.is_superuser else obj.role

    def get_profile_image(self, obj):
        creator_profile = getattr(obj, "creator_profile", None)
        image = creator_profile.avatar if creator_profile and creator_profile.avatar else obj.profile_image
        if not image:
            return None
        url = reverse("account-profile-image", kwargs={"pk": obj.pk})
        return f"{url}?{urlencode({'v': image.name})}"


class AccountProfileSerializer(serializers.ModelSerializer):
    profile_image = serializers.ImageField(required=False)

    class Meta:
        model = User
        fields = ["profile_image"]

    def validate_profile_image(self, image):
        if image.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("La foto de perfil no puede superar 5 MB.")
        return image

    def update(self, instance, validated_data):
        image = validated_data.get("profile_image")
        if image is None:
            return instance
        if instance.role == User.Role.CREATOR and hasattr(instance, "creator_profile"):
            creator_profile = instance.creator_profile
            creator_profile.avatar = image
            creator_profile.save(update_fields=["avatar"])
        else:
            instance.profile_image = image
            instance.save(update_fields=["profile_image"])
        return instance


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "La contraseña actual no es correcta."})
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Las contraseñas nuevas no coinciden."})
        validate_password(attrs["new_password"], user=user)
        return attrs

    def save(self, **kwargs):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        return user


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    birth_date = serializers.DateField()
    invite = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["username", "email", "password", "birth_date", "invite"]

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
        if not invite:
            return User.objects.create_user(**validated_data)
        with transaction.atomic():
            invite = SubscriptionInvite.objects.select_for_update().select_related("tier").get(pk=invite.pk)
            if invite.used_at or not invite.tier.is_active:
                raise serializers.ValidationError({"invite": "Este enlace ya fue usado o no es válido."})
            user = User.objects.create_user(**validated_data)
            subscription = Subscription.objects.create(
                fan=user,
                tier=invite.tier,
                current_period_end=timezone.now() + timedelta(days=invite.duration_days),
            )
            invite.used_at = timezone.now()
            invite.used_by = user
            invite.subscription = subscription
            invite.save(update_fields=["used_at", "used_by", "subscription"])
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
