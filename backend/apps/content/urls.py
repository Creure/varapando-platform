from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AlbumViewSet, AdvertisementViewSet, ContentCommentDeleteView, ContentCommentListCreateView, ContentFeedbackView, CreatorPromotionViewSet, FeaturedView, ForYouFeedView, PhotoViewSet, VideoViewSet, serve_photo, serve_video_thumbnail, stream_video

router = DefaultRouter()
router.register("videos", VideoViewSet, basename="video")
router.register("albums", AlbumViewSet, basename="album")
router.register("photos", PhotoViewSet, basename="photo")
router.register("advertisements", AdvertisementViewSet, basename="advertisement")
router.register("creator-promotions", CreatorPromotionViewSet, basename="creator-promotion")
urlpatterns = router.urls + [
    path("for-you/", ForYouFeedView.as_view(), name="for-you-feed"),
    path("creators/<slug:handle>/featured/", FeaturedView.as_view()),
    path("featured/", FeaturedView.as_view()),
    path("videos/<int:pk>/stream/", stream_video, name="video-stream"),
    path("videos/<int:pk>/thumbnail/", serve_video_thumbnail, name="video-thumbnail"),
    path("photos/<int:pk>/image/", serve_photo, name="photo-image"),
    path("photos/<int:pk>/comments/", ContentCommentListCreateView.as_view(), {"media_type": "photo"}, name="photo-comments"),
    path("videos/<int:pk>/comments/", ContentCommentListCreateView.as_view(), {"media_type": "video"}, name="video-comments"),
    path("photos/<int:pk>/<str:kind>/", ContentFeedbackView.as_view(), {"media_type": "photo"}, name="photo-feedback"),
    path("videos/<int:pk>/<str:kind>/", ContentFeedbackView.as_view(), {"media_type": "video"}, name="video-feedback"),
    path("comments/<int:pk>/", ContentCommentDeleteView.as_view(), name="comment-detail"),
]
