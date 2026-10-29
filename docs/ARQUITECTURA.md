# Decisiones de arquitectura

- **Ledger**: el saldo nunca es un campo editable; se calcula sumando `Entry`. Cada `Transaction` suma 0.
  La cuenta `platform_float` queda en negativo por los créditos emitidos (es el pasivo de la plataforma).
- **Temas**: el tema es JSON validado con lista cerrada (hex, layouts, fuentes) y el frontend lo aplica como
  variables CSS en un contenedor `[data-themed]`, así un perfil nunca puede inyectar CSS arbitrario.
- **Destacados**: filas por `(creadora, semana, posición)`; la API solo devuelve la semana actual, así que
  sin selección la sección desaparece sola.
- **Auth**: Token DRF por coherencia con tus otros proyectos. Para producción pública evalúa cookies HttpOnly.
