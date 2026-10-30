from django.contrib import admin
from .models import CardCheckout, PayoutAccount

admin.site.register(PayoutAccount)


@admin.register(CardCheckout)
class CardCheckoutAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "credits", "amount_minor", "currency", "status", "created_at", "paid_at")
    list_filter = ("status", "currency", "created_at")
    search_fields = ("id", "user__username", "provider_link_id")
    readonly_fields = tuple(field.name for field in CardCheckout._meta.fields)
