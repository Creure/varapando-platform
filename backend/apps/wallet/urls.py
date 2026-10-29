from django.urls import path

from .views import DevTopUpView, TipView, WalletView

urlpatterns = [
    path("", WalletView.as_view()),
    path("tip/", TipView.as_view()),
    path("dev-topup/", DevTopUpView.as_view()),
]
