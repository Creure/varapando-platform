from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import AdminLoginHistoryView, LoginView, MeView, PasswordChangeView, ProfileImageView, RegisterView, UserManagementViewSet

router = DefaultRouter()
router.register("users", UserManagementViewSet, basename="managed-user")

urlpatterns = router.urls + [
    path("register/", RegisterView.as_view()),
    path("login/", LoginView.as_view()),
    path("login-history/", AdminLoginHistoryView.as_view()),
    path("me/", MeView.as_view()),
    path("profile-image/<int:pk>/", ProfileImageView.as_view(), name="account-profile-image"),
    path("password/", PasswordChangeView.as_view()),
]
