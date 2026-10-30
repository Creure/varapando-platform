from django.urls import path

from .views import CardCheckoutStatusView, CardCheckoutView, LustifyWebhookView, PayoutAccountView

urlpatterns = [
    path("card-checkout/", CardCheckoutView.as_view()),
    path("card-checkout/<uuid:checkout_id>/", CardCheckoutStatusView.as_view()),
    path("lustify/webhook/", LustifyWebhookView.as_view()),
    path("payout-account/", PayoutAccountView.as_view()),
]
