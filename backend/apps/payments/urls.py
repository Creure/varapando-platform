from django.urls import path

from .views import (
    CardCheckoutStatusView,
    CardCheckoutView,
    LustifyConfigurationView,
    LustifyWebhookView,
    PayoutAccountView,
)

urlpatterns = [
    path("admin/lustify/", LustifyConfigurationView.as_view()),
    path("card-checkout/", CardCheckoutView.as_view()),
    path("card-checkout/<uuid:checkout_id>/", CardCheckoutStatusView.as_view()),
    path("lustify/webhook/", LustifyWebhookView.as_view()),
    path("payout-account/", PayoutAccountView.as_view()),
]
