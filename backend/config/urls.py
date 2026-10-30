from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("staff-console/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/", include("apps.creators.urls")),
    path("api/", include("apps.content.urls")),
    path("api/", include("apps.subscriptions.urls")),
    path("api/wallet/", include("apps.wallet.urls")),
    path("api/payments/", include("apps.payments.urls")),
    path("api/", include("apps.moderation.urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
