from django.urls import path

from .views import (
    AdminBalanceAdjustmentView,
    AdminBalanceAuditView,
    AdminRechargeRequestsView,
    AdminReviewRechargeView,
    DevTopUpView,
    PlatformBankDetailsView,
    RechargeReceiptView,
    RechargeRequestsView,
    TipView,
    WalletView,
)

urlpatterns = [
    path("", WalletView.as_view()),
    path("tip/", TipView.as_view()),
    path("dev-topup/", DevTopUpView.as_view()),
    path("bank-details/", PlatformBankDetailsView.as_view()),
    path("recharges/", RechargeRequestsView.as_view()),
    path("recharges/<uuid:request_id>/receipt/", RechargeReceiptView.as_view()),
    path("admin/recharges/", AdminRechargeRequestsView.as_view()),
    path("admin/recharges/<uuid:request_id>/review/", AdminReviewRechargeView.as_view()),
    path("admin/adjust/", AdminBalanceAdjustmentView.as_view()),
    path("admin/audit/", AdminBalanceAuditView.as_view()),
]
