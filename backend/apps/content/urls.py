from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AlbumViewSet, AdvertisementViewSet, CreatorPromotionViewSet, FeaturedView, PhotoViewSet, VideoViewSet, serve_photo, stream_video

router = DefaultRouter()
router.register("videos", VideoViewSet, basename="video")
router.register("albums", AlbumViewSet, basename="album")
router.register("photos", PhotoViewSet, basename="photo")
router.register("advertisements", AdvertisementViewSet, basename="advertisement")
router.register("creator-promotions", CreatorPromotionViewSet, basename="creator-promotion")
urlpatterns = router.urls + [
    path("creators/<slug:handle>/featured/", FeaturedView.as_view()),
    path("featured/", FeaturedView.as_view()),
    path("videos/<int:pk>/stream/", stream_video, name="video-stream"),
    path("photos/<int:pk>/image/", serve_photo, name="photo-image"),
]
