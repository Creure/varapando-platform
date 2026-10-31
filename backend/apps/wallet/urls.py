from django.urls import path

from .views import (
    AdminBalanceAdjustmentView,
    AdminBalanceAuditView,
    AdminCardCheckoutHistoryView,
    AdminTransactionHistoryView,
    DevTopUpView,
    TipView,
    WalletView,
)

urlpatterns = [
    path("", WalletView.as_view()),
    path("tip/", TipView.as_view()),
    path("dev-topup/", DevTopUpView.as_view()),
    path("admin/adjust/", AdminBalanceAdjustmentView.as_view()),
    path("admin/audit/", AdminBalanceAuditView.as_view()),
    path("admin/transactions/", AdminTransactionHistoryView.as_view()),
    path("admin/card-checkouts/", AdminCardCheckoutHistoryView.as_view()),
]
