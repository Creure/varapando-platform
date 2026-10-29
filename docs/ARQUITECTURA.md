# Decisiones de arquitectura

- **Ledger**: el saldo nunca es un campo editable; se calcula sumando `Entry`. Cada `Transaction` suma 0.
  La cuenta `platform_float` queda en negativo por los créditos emitidos (es el pasivo de la plataforma).
- **Temas**: el tema es JSON validado con lista cerrada (hex, layouts, fuentes) y el frontend lo aplica como
  variables CSS en un contenedor `[data-themed]`, así un perfil nunca puede inyectar CSS arbitrario.
- **Destacados**: filas por `(creadora, semana, posición)`; la API solo devuelve la semana actual, así que
  sin selección la sección desaparece sola.
- **Auth**: Token DRF por coherencia con tus otros proyectos. Para producción pública evalúa cookies HttpOnly.
- **Vistas**: `ContentView` registra un HMAC del usuario o del identificador aleatorio guardado en el navegador, con unicidad por medio. El contador se incrementa una vez por cuenta/navegador y publicación; fotos al servir el archivo, videos al comenzar a reproducirse y perfiles al abrirse. El HMAC usa `SECRET_KEY`, así que cambiarla permite volver a contar visitas existentes.
- **Comentarios**: `ContentComment` tiene una relación obligatoria con una foto o un video y con su autor. La API comprueba `can_view` tanto al leer como al publicar; publicar requiere autenticación. El autor, la creadora del medio o administración pueden borrar el comentario.
- **Invitaciones**: la creadora emite un enlace de un solo uso después de confirmar el pago, con plan y duración. Al registrarse, la transacción crea la cuenta y la suscripción; no se crea una solicitud de aprobación para los enlaces nuevos. Los enlaces usados se conservan como historial y solo se pueden borrar los que no se usaron.
- **Miniaturas**: las miniaturas de videos publicados se sirven desde un endpoint público, incluso si el video requiere membresía o compra. La transmisión del archivo original sigue protegida por `can_view` y el enlace firmado.
