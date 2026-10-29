from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import LoginView, MeView, PasswordChangeView, RegisterView, UserManagementViewSet

router = DefaultRouter()
router.register("users", UserManagementViewSet, basename="managed-user")

urlpatterns = router.urls + [
    path("register/", RegisterView.as_view()),
    path("login/", LoginView.as_view()),
    path("me/", MeView.as_view()),
    path("password/", PasswordChangeView.as_view()),
]
