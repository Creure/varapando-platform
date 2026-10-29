from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import InviteDeleteView, InviteLookupView, SubscriptionRequestDecisionView, SubscriptionViewSet

router = DefaultRouter()
router.register("subscriptions", SubscriptionViewSet, basename="subscription")
urlpatterns = router.urls + [
    path("subscription-invites/lookup/", InviteLookupView.as_view()),
    path("subscription-invites/<int:invite_id>/", InviteDeleteView.as_view()),
    path("subscription-requests/<int:request_id>/decision/", SubscriptionRequestDecisionView.as_view()),
]
