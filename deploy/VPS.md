# Despliegue beta de VaRapando en un VPS

La aplicación usa Docker Compose, PostgreSQL, Gunicorn, Nginx y Caddy. Caddy gestiona HTTPS. PostgreSQL, archivos multimedia y archivos estáticos persisten fuera de los contenedores. Los videos se guardan en `/srv/varapando/media/videos/`, fuera del directorio del proyecto.

## Cómo está configurado el despliegue de este repositorio

El flujo está en [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml). Un push a `main` o una ejecución manual (`workflow_dispatch`) compila React con Node 22 y ejecuta la comprobación de Django con Python 3.12. El despliegue al VPS solo ocurre cuando la variable de Actions `VPS_DEPLOY_ENABLED` vale `true`; de otro modo el workflow termina después de compilar y validar.

Cuando está habilitado, GitHub Actions se conecta por SSH usando `VPS_HOST`, `VPS_USER`, `VPS_SSH_PRIVATE_KEY` y `VPS_KNOWN_HOSTS`; sincroniza el repositorio con `rsync` a `/opt/varapando` (valor por defecto), excluyendo `.env`, medios locales y dependencias; y ejecuta `docker compose up -d --build`, seguido de un reinicio de Caddy. El workflow crea `.env` con claves aleatorias solo si falta, y conserva el archivo privado en despliegues posteriores. La carpeta de medios persistente está separada en `/srv/varapando/media`.

La arquitectura de ejecución es: Caddy termina HTTPS público (puertos 80/443) y enruta a Nginx; Nginx sirve el frontend React/Vite y los recursos estáticos, y pasa `/api` a Django REST Framework/Gunicorn; PostgreSQL 16 guarda los datos. Docker Compose mantiene los servicios y volúmenes. Las imágenes de construcción usan Python 3.12, Node 22, Nginx Alpine y PostgreSQL 16 Alpine.

El repositorio muestra el método y los nombres de configuración, pero no contiene los secretos de GitHub ni el historial de ejecuciones de Actions. Por eso `VPS_USER` y `VPS_DEPLOY_ENABLED` efectivos deben confirmarse en la configuración del repositorio/Actions; el valor `deploy` que aparece en esta guía es la cuenta recomendada, no una prueba de qué cuenta quedó guardada en los secretos. El host predeterminado documentado es `169.58.10.208`.

El frontend incluye manifiesto, iconos y service worker para instalarse como PWA. El service worker no almacena en caché `/api/` ni `/media/`, y la pantalla offline no expone contenido.

## Requisitos

- VPS Linux con Docker Engine, Docker Compose v2 y `rsync`.
- La IP pública `169.58.10.208`; también funciona con un dominio cuyo registro DNS `A` apunte a esa IP.
- Puertos TCP 80 y 443 abiertos en el firewall del VPS y del proveedor.
- Para esta beta, al menos 2 vCPU, 4 GB de RAM y disco suficiente para los videos.

## Primera instalación del servidor

Usa una cuenta de despliegue con permisos para ejecutar Docker. No guardes una clave privada de despliegue dentro del repositorio. Como `root`, crea la cuenta y las carpetas persistentes; el contenedor Django escribe con UID/GID 10001:

```sh
adduser --disabled-password --gecos '' deploy
usermod -aG docker deploy
install -d -o 10001 -g 10001 -m 0751 /srv/varapando/media
install -d -o deploy -g deploy -m 0750 /opt/varapando
```

Instala una clave pública SSH de despliegue en la cuenta `deploy`, vuelve a iniciar sesión para que se aplique el grupo `docker` y comprueba que puede ejecutar `docker compose`. El workflow de GitHub Actions sincroniza el código a `/opt/varapando` y ejecuta Compose por SSH. La carpeta `/srv/varapando/media` no forma parte de esa sincronización.

El directorio raíz de medios usa modo `0751`: Nginx necesita permiso de búsqueda para servir avatares públicos desde el volumen compartido, pero no permiso para listar su contenido. Las rutas originales de fotos y videos siguen bloqueadas por Nginx.

En `/opt/varapando`, crea el archivo privado de entorno:

```sh
cp .env.example .env
chmod 600 .env
```

Edita `.env` con la IP o dominio elegido en `DOMAIN`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `CORS_ORIGINS` y contraseñas aleatorias. El `.env.example` viene preparado para `varapando.xyz` y `www.varapando.xyz`. Genera las claves con:

```sh
python3 -c 'import secrets; print(secrets.token_urlsafe(64))'
python3 -c 'import base64, os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())'
openssl rand -hex 32
```

Usa las salidas, respectivamente, para `DJANGO_SECRET_KEY`, `FIELD_ENCRYPTION_KEY` y `POSTGRES_PASSWORD`. La clave Fernet cifra información bancaria: guárdala en un gestor de secretos con una copia de seguridad. Si se pierde, esos datos no podrán descifrarse. Ajusta `MEDIA_HOST_PATH` si eliges otra ubicación, y conserva esa ruta fuera del proyecto.

El Caddyfile solicita a Let's Encrypt el perfil `shortlived`: permite HTTPS público tanto para dominios como para direcciones IP. Los certificados IP duran 160 horas; Caddy los renueva automáticamente. Si luego usas un dominio, cambia `DOMAIN`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` y `CORS_ORIGINS`, y asegúrate de que DNS apunte a `169.58.10.208`. Deja abiertos los puertos 80 y 443 para la validación y el tráfico HTTPS. [Let's Encrypt documenta la emisión y duración de certificados IP](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability).

## Primer arranque

```sh
cd /opt/varapando
docker compose up -d --build
docker compose ps
docker compose logs -f caddy backend
docker compose exec backend python manage.py createsuperuser
```

El backend ejecuta migraciones y recopila estáticos al arrancar. Abre `https://169.58.10.208/` o `https://TU_DOMINIO/`; el administrador queda en `/admin/`.

## Autodespliegue desde GitHub

Guarda estos **Actions secrets** en el repositorio:

- `VPS_HOST`: `169.58.10.208` (o el nombre de host configurado).
- `VPS_USER`: `deploy`.
- `VPS_SSH_PRIVATE_KEY`: clave privada dedicada que inicia sesión como `VPS_USER`.
- `VPS_KNOWN_HOSTS`: salida verificada de `ssh-keyscan -p PUERTO VPS_HOST`; compara la huella con la consola del proveedor antes de guardarla.

Opcionalmente, configura estas **Actions variables**:

- `VPS_DEPLOY_ENABLED`: pon `true` cuando el servidor y los tres secretos SSH estén listos. Sin esta variable, los pushes compilan y validan el proyecto, pero omiten el despliegue al VPS.
- `VPS_SSH_PORT`: puerto SSH, por defecto `22`.
- `VPS_DEPLOY_PATH`: ruta del proyecto, por defecto `/opt/varapando`.
- `VPS_DOMAIN`: dominio configurado; al desplegar actualiza `DOMAIN`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` y `CORS_ORIGINS` en el `.env` privado del VPS.

Al hacer push a `main`, GitHub Actions construye el frontend, valida la configuración Django de producción, sincroniza el código y ejecuta `docker compose up -d --build`. En el primer despliegue, si `.env` no existe, el workflow lo crea desde `.env.example`, genera claves aleatorias y aplica permisos `600`. Después conserva ese archivo privado y nunca lo sincroniza desde Git. También se puede iniciar manualmente con `workflow_dispatch`.

## Datos y copias de seguridad

- Videos: `/srv/varapando/media/videos/` en el host, montado en `/app/media` del backend.
- Fotos y otros medios: `/srv/varapando/media/`.
- PostgreSQL: volumen Docker `postgres_data`.
- Estáticos: volumen Docker `static_data`.

Respalda la base de datos y `/srv/varapando/media` fuera del VPS; ensaya la restauración. Ejemplo de respaldo de PostgreSQL:

```sh
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > varapando-db.sql
```

Protege también `.env` y conserva `FIELD_ENCRYPTION_KEY` de forma segura y separada. El disco local del VPS no sustituye una copia externa.

## Alcance de esta beta

- El registro abierto, perfiles, membresías, álbumes, contenido, moderación y administración usan el backend. Cualquier persona puede crear una cuenta; las creadoras no generan enlaces de invitación.
- Lustify procesa las compras de monedas con checkout y webhooks; los retiros aun no se procesan desde la plataforma. La recarga de prueba solo aparece con `DEBUG=True` y esta desactivada en produccion.
- La edad es declarada por el usuario; todavía no existe verificación de identidad/edad ni un proceso de moderación suficiente para abrir el servicio al público. Limita el acceso hasta completar esos procesos y revisar requisitos legales.
- Nginx bloquea el acceso directo a `/media/videos/` y `/media/photos/`; la reproducción y las imágenes pasan por endpoints del backend que aplican permisos.

## Diagnóstico

```sh
docker compose ps
docker compose logs --tail=200 backend web caddy db
docker compose exec backend python manage.py check --deploy
```

Si HTTPS no se emite, revisa DNS y puertos 80/443. Si Django rechaza el host, revisa `ALLOWED_HOSTS`; para errores CSRF, revisa `CSRF_TRUSTED_ORIGINS` y el encabezado `X-Forwarded-Proto`.
