from django.contrib import admin
from .models import Advertisement, CreatorPromotion, FeaturedVideo, PhotoPost, Video, VideoPurchase

@admin.register(Advertisement)
class AdvertisementAdmin(admin.ModelAdmin):
    list_display = ["title", "is_active", "position", "created_at"]
    list_filter = ["is_active"]
    search_fields = ["title"]
    ordering = ["position", "-created_at"]


admin.site.register([Video, VideoPurchase, FeaturedVideo, PhotoPost])


@admin.register(CreatorPromotion)
class CreatorPromotionAdmin(admin.ModelAdmin):
    list_display = ["title", "creator", "is_active", "position", "created_at"]
    list_filter = ["is_active"]
    search_fields = ["title", "creator__handle", "creator__display_name"]
    ordering = ["position", "-created_at"]
