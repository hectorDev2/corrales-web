# SEO local: restobar-corrales.com (2026-12-19)

**Puntaje estimado: 22/100.** Negocio: restaurante con local (pollería).

| Área | Puntos | Hallazgo |
|---|---|---|
| Perfil de Google (GBP) | 3/25 | El sitio no enlaza ni muestra un perfil o mapa |
| Reseñas | 2/20 | No se muestran reseñas ni valoración |
| SEO local en página | 10/20 | Portada con «Cusco» en título y H1; sin dirección visible; /menu sin H1 |
| Nombre, dirección, teléfono | 2/15 | Teléfono y WhatsApp parecen de ejemplo; ciudad contradictoria |
| Datos estructurados | 4/10 | `Restaurant` sin calle, teléfono, geo, horario, imagen ni rango de precios |
| Autoridad local | 1/10 | Sin señales detectadas en el sitio |

## Acciones por prioridad

Crítico
1. Reemplazar teléfono `505-0505` y WhatsApp `51999999999` (Footer.tsx, FloatingActions.tsx, ReservaForm.tsx, contactanos/page.tsx; el pie también puede venir del admin).
2. Definir la ciudad real: portada y schema dicen Cusco; NosotrosPage.tsx dice Chorrillos, Lima.

Alto
3. Crear o reclamar el Perfil de Empresa de Google (categoría principal: pollería / restaurante de pollo a la brasa).
4. Mostrar dirección y horario en el pie y en contacto, iguales a los del perfil.
5. Completar el schema `Restaurant`: streetAddress, telephone, geo (5 decimales), openingHoursSpecification, image, priceRange.
6. Pedir reseñas a clientes de forma continua y responderlas, sin filtrar por satisfacción.

Medio
7. Añadir H1 a /menu.
8. Mapa o enlace «Cómo llegar» en contacto.
9. Perfiles en Apple Maps, Bing Places, Facebook y TripAdvisor con los mismos datos.
10. Publicar los cambios de sitemap e indexación (el sitio publicado aún tiene la versión anterior).

## Cómo comprobarlo
El perfil aparece al buscar «Pollería Corrales Cusco»; llamadas y WhatsApp llegan; reseñas nuevas cada 2–3 semanas. Revisar en 30 días.

## No evaluado
Posición real en Maps, existencia del perfil de Google, reseñas, enlaces entrantes y velocidad. Dos búsquedas web (solo desde EE. UU.) no encontraron el negocio; eso no prueba que no exista.

## Actualización con la ficha de Google (2026-12-19)

El perfil de Google existe: «Corrales», 3.5 ★ (607 reseñas), Pedro Vilca Apaza, Cusco 08002,
984 020 293, todos los días 1–10 p. m., **sin sitio web enlazado**. Esto reemplaza las filas de
perfil y reseñas y la acción 3 (no hay que crearlo).

Hecho en el código (sin publicar): teléfono, WhatsApp, dirección, mapa y schema.

Pendiente: enlazar el sitio en la ficha; responder reseñas (las visibles mencionan demoras y papas
crudas); confirmar horario (la web acepta pedidos desde las 11:00) y la historia de «Nosotros».
