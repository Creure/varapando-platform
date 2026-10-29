from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import SubscriptionRequestDecisionView, SubscriptionViewSet

router = DefaultRouter()
router.register("subscriptions", SubscriptionViewSet, basename="subscription")
urlpatterns = router.urls + [
    path("subscription-requests/<int:request_id>/decision/", SubscriptionRequestDecisionView.as_view()),
]
