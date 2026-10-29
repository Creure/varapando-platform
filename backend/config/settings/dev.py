from .base import *  # noqa

DEBUG = True
ALLOWED_HOSTS = ["*"]
CORS_ALLOW_ALL_ORIGINS = True
# Solo desarrollo: clave fija para poder probar el cifrado.
FIELD_ENCRYPTION_KEY = FIELD_ENCRYPTION_KEY or "ZmDfcTF7_60GrrY167zsiPd67pEvs0aGOv2oasOM1Pg="
