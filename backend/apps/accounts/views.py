from rest_framework import permissions, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView
from django.http import FileResponse
from mimetypes import guess_type

from .serializers import AccountProfileSerializer, AdminCreateUserSerializer, PasswordChangeSerializer, RegisterSerializer, UserSerializer, ManagedUserSerializer
from .models import User
from rest_framework.permissions import BasePermission
from django.contrib.auth import authenticate


def _auth_payload(user):
    token, _ = Token.objects.get_or_create(user=user)
    return {"token": token.key, "user": UserSerializer(user).data}


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        return Response(_auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user = authenticate(
            username=request.data.get("username", ""),
            password=request.data.get("password", ""),
        )
        if not user:
            return Response({"detail": "Usuario o contraseña incorrectos."}, status=400)
        return Response(_auth_payload(user))


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = AccountProfileSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


class ProfileImageView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        user = User.objects.filter(pk=pk, is_active=True).first()
        if not user:
            return Response({"detail": "Foto no encontrada."}, status=status.HTTP_404_NOT_FOUND)
        creator_profile = getattr(user, "creator_profile", None)
        image = creator_profile.avatar if creator_profile and creator_profile.avatar else user.profile_image
        if not image:
            return Response({"detail": "Foto no encontrada."}, status=status.HTTP_404_NOT_FOUND)
        try:
            response = FileResponse(image.open("rb"), content_type=guess_type(image.name)[0] or "application/octet-stream")
        except FileNotFoundError:
            return Response({"detail": "Foto no encontrada."}, status=status.HTTP_404_NOT_FOUND)
        response["Cache-Control"] = "public, max-age=3600"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class PasswordChangeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        Token.objects.filter(user=user).delete()
        token = Token.objects.create(user=user)
        return Response({"detail": "Contraseña actualizada.", "token": token.key})


class IsPlatformAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and (user.is_superuser or user.role == User.Role.ADMIN))


class UserManagementViewSet(viewsets.ModelViewSet):
    serializer_class = ManagedUserSerializer
    permission_classes = [IsPlatformAdmin]
    http_method_names = ["get", "post", "patch", "head", "options"]
    queryset = User.objects.order_by("-date_joined")

    def get_serializer_class(self):
        if self.action == "create":
            return AdminCreateUserSerializer
        return super().get_serializer_class()

    def get_queryset(self):
        queryset = super().get_queryset()
        search = self.request.query_params.get("search", "").strip()
        if search:
            from django.db.models import Q
            queryset = queryset.filter(Q(username__icontains=search) | Q(email__icontains=search))
        return queryset
