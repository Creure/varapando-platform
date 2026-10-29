import re

from rest_framework import serializers

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
COLOR_KEYS = ("background", "surface", "text", "accent")
LAYOUTS = {"classic", "grid", "magazine"}
FONTS = {"display", "sans", "serif"}
KEYS = set(COLOR_KEYS) | {"layout", "font"}


def validate_theme(value):
    """El tema se inyecta como variables CSS: solo se aceptan valores de una lista cerrada."""
    if not isinstance(value, dict):
        raise serializers.ValidationError("El tema debe ser un objeto.")
    extra = set(value) - KEYS
    if extra:
        raise serializers.ValidationError(f"Claves no permitidas: {', '.join(sorted(extra))}")
    for k in COLOR_KEYS:
        if k in value and not HEX.match(str(value[k])):
            raise serializers.ValidationError(f"'{k}' debe ser un color hex como #FF5C8A.")
    if value.get("layout", "classic") not in LAYOUTS:
        raise serializers.ValidationError("Layout no válido.")
    if value.get("font", "display") not in FONTS:
        raise serializers.ValidationError("Fuente no válida.")
    return value
