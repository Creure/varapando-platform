from rest_framework.routers import DefaultRouter

from .views import CreatorAppointmentViewSet, CreatorProfileViewSet, TierViewSet

router = DefaultRouter()
router.register("creators", CreatorProfileViewSet, basename="creator")
router.register("tiers", TierViewSet, basename="tier")
router.register("appointments", CreatorAppointmentViewSet, basename="appointment")
urlpatterns = router.urls
