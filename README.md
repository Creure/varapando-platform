# VaRapando

Núcleo del sistema: Django + DRF (backend) y React 19 + TypeScript + Vite + Tailwind v4 (frontend).
El nombre de la plataforma y de la moneda se cambian en `frontend/src/config.ts`.

## Desplegar beta en un VPS

La guía de Docker Compose, PostgreSQL, HTTPS, variables privadas, respaldos y límites conocidos está en [`deploy/VPS.md`](deploy/VPS.md). La beta usa `DEBUG=False` y no carga datos de demostración.

## Arrancar en desarrollo

```powershell
# Backend
cd backend
python -m venv .venv ; .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver

# Frontend (otra terminal)
cd frontend
npm install
npm run dev        # http://localhost:5173 (proxy a :8000)
```

En desarrollo, el monedero muestra un botón para añadir créditos de prueba (`/api/wallet/dev-topup/`, solo con `DEBUG=True`).

## Qué incluye el núcleo

| App | Contenido |
|---|---|
| `accounts` | Registro/login con Token, roles (fan, creadora, admin), bloqueo de menores de 18 |
| `creators` | Perfil de creadora, **tema personalizable** (colores, layout, tipografía, validado en servidor) y planes de suscripción |
| `content` | Videos, fotos y álbumes mixtos (públicos, miembros o pago único), más **10 destacados semanales opcionales** |
| `subscriptions` | Suscripción pagada con créditos, cancelación, control de acceso al contenido |
| `wallet` | **Moneda virtual** con ledger de doble entrada inmutable; comisión de plataforma configurable |
| `payments` | Datos bancarios de la creadora **cifrados** (Fernet), siempre privados |
| `moderation` | Reportes de videos y perfiles |

## Protecci?n y administraci?n de cuentas

- `/api/videos/<id>/stream/` comprueba el acceso antes de servir el video, admite solicitudes por rangos y usa enlaces firmados con vencimiento de 12 horas.
- La pagina `/admin/users` permite buscar cuentas, cambiar su rol y suspenderlas o reactivarlas. El endpoint requiere una cuenta con rol `admin` o superusuario.
- El reproductor oculta las opciones de descarga, PiP y reproducción remota, bloquea el menú contextual y superpone una marca de agua con el usuario en contenido exclusivo. El video se transmite con caché desactivada; el service worker de la PWA no intercepta API ni medios.
- Estas medidas disuaden descargas casuales, pero una web instalada sigue siendo una web: no puede bloquear de forma fiable capturas/grabaciones del sistema operativo ni una cámara externa. Para protección más fuerte se requiere video cifrado con DRM y un servidor de licencias; la captura por otro dispositivo seguirá siendo posible.
- La app se puede instalar desde el aviso del navegador en Android y escritorio. En iPhone/iPad usa Compartir > Añadir a pantalla de inicio. La pantalla sin conexión no guarda publicaciones, imágenes ni videos.

## Web app instalable

VaRapando incluye manifiesto, iconos, service worker y una pantalla offline. Los recursos de la app pueden instalarse en teléfonos y computadoras; los datos, API y medios privados siempre necesitan conexión y no se almacenan en caché.

## Fase 2 (pendiente)

- Procesador de pagos de alto riesgo y webhook que llame a `wallet.services.credit_purchase`.
- Retiros de creadoras (`Transaction.Kind.PAYOUT`) usando `CREDIT_PAYOUT_USD`.
- Verificación de edad e identidad (KYC), cola de moderación y detección de CSAM.
- URLs firmadas con expiración y streaming HLS para el video.
- Decidir si la información bancaria también se mostrará públicamente (hoy es solo privada).


## Datos de demostracion

Al iniciar `run.ps1` se cargan de forma idempotente tres perfiles de creadoras, publicaciones de muestra, tres cuentas de fans con membresias activas y creditos de prueba. Tambien puedes cargarlos manualmente con `cd backend; python manage.py seed_demo`.

Todas las cuentas de demostracion usan la contrasena `Demo12345!`: `demo.luna`, `demo.valeria`, `demo.ines` y `demo.tokyo` son creadoras; `demo.ana`, `demo.marcos` y `demo.carla` son fans. Las publicaciones son previews visuales sin archivos de video, para que la pagina no muestre reproductores vacios.


## Galeria de fotos

Cada perfil tiene una galeria de fotos. Desde Mi estudio > Fotos se pueden publicar y eliminar imagenes, con visibilidad publica o solo para miembros. Los archivos se sirven por un endpoint que comprueba la membresia; en produccion configura almacenamiento privado y evita publicar `MEDIA_ROOT`.

## Visitas y comentarios

Los perfiles, fotos y videos muestran un contador de vistas. Se cuenta una visita por cuenta o por navegador (identificador local) para cada contenido; las fotos cuentan cuando se sirven y los videos al iniciar la reproducción. Los comentarios están asociados al medio y solo se muestran a personas con acceso a él. Para publicar hace falta iniciar sesión; quien comenta y la creadora pueden eliminar comentarios.


## Anuncios

La cuenta administradora puede gestionar anuncios desde **Anuncios** en el menú lateral: agregar una imagen o un video (MP4, WebM, MOV o M4V), configurar su título, destino, orden y estado, y eliminarlos. Solo los anuncios activos aparecen en Descubrir; los videos se reproducen silenciados y en bucle.


En desarrollo, `run.ps1` tambien carga dos anuncios graficos de ejemplo. Puedes volver a cargarlos con `cd backend; python manage.py seed_ads`. Se guardan en `MEDIA_ROOT/ads/images/` y son anuncios demostrativos que puedes editar o desactivar desde Django Admin.

## Roles y monetizacion de videos

- Las cuentas nuevas se registran como fans. Solo una persona administradora puede asignar el rol de creadora desde `/admin/users`; luego esa cuenta puede crear y configurar su canal.
- En Mi estudio > Canal, la creadora puede definir el acceso predeterminado y el precio de pago por video. Cada publicacion tambien puede ajustar esos valores.
- Los videos de pago por video se cobran una sola vez en VaRapando. La compra queda asociada a la cuenta y el servidor valida ese permiso antes de transmitir el archivo.
- Cualquier persona puede crear una cuenta desde la pantalla de acceso/registro. Las cuentas nuevas son fans; una persona administradora asigna el rol de creadora. Las creadoras no generan enlaces de invitación: cada fan crea su cuenta y puede suscribirse desde los planes del canal. Los videos publicados muestran su miniatura a cualquier visitante, aunque el archivo del video siga bloqueado hasta tener acceso.

## Álbumes mixtos

Las creadoras pueden agrupar fotos y videos en álbumes con acceso público, para miembros o de pago único. El acceso del álbum controla su contenido. La guía de despliegue explica qué flujos financieros y verificaciones siguen pendientes antes de abrir el servicio al público.

## Promoción de canales

En Mi estudio > Promoción, cada creadora puede publicar hasta cinco tarjetas con imágenes elegidas, título y texto breve. Las tarjetas activas aparecen en Descubrir y enlazan al canal; las imágenes promocionales son públicas y no exponen fotos o videos privados.
