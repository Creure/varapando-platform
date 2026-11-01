import ipaddress


def get_client_ip(request):
    """Read the address explicitly supplied by the trusted reverse proxy."""
    candidate = request.META.get("HTTP_X_REAL_IP", "").strip()
    if not candidate:
        candidate = request.META.get("REMOTE_ADDR", "").strip()
    if not candidate:
        return None
    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None
