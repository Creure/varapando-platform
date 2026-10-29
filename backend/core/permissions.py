from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsCreator(BasePermission):
    message = "Solo las creadoras pueden hacer esto."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and hasattr(u, "creator_profile"))


class IsOwnerOrReadOnly(BasePermission):
    """El objeto debe exponer `owner_user` (la cuenta dueña)."""

    def has_object_permission(self, request, view, obj):
        return request.method in SAFE_METHODS or obj.owner_user == request.user
