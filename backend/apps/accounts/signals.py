from django.contrib.auth.signals import user_logged_in
from django.dispatch import receiver

from .client_ip import get_client_ip
from .models import LoginHistory


@receiver(user_logged_in, dispatch_uid="accounts.record_admin_session_login")
def record_session_login(sender, request, user, **kwargs):
    if request is not None and user is not None and user.is_active:
        LoginHistory.objects.create(user=user, ip_address=get_client_ip(request))
