from django.urls import path

from .views import PayoutAccountView

urlpatterns = [path("payout-account/", PayoutAccountView.as_view())]
