from rest_framework.routers import DefaultRouter

from .views import CreatorProfileViewSet, TierViewSet

router = DefaultRouter()
router.register("creators", CreatorProfileViewSet, basename="creator")
router.register("tiers", TierViewSet, basename="tier")
urlpatterns = router.urls
