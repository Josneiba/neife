# Neife · Propiedades

Tercera sección de Neife (junto a **Casos legales** e **Inversión**). Sirve para administrar un arriendo desde tres roles:
**propietario**, **arrendatario** y **corredor**. Está hecha con el diseño, la base de datos y el inicio de sesión de Neife
(no usa nada del proyecto «NeiFe_Propiedades»: ni NextAuth, ni Tailwind, ni shadcn, ni su base de datos).

## Rutas

| Ruta | Qué es |
|---|---|
| `/` | Portada con tres opciones (casos legales, inversión, propiedades) |
| `/propiedades` | Landing pública de la sección |
| `/propiedades/invitacion/[token]` | El arrendatario vincula su cuenta con el enlace que le envían |
| `/propiedades/panel` | Inicio con **indicadores clave** (mismo estilo que el CRM) |
| `/propiedades/panel/propiedades` (+ `/nueva`, `/[id]`) | Propiedades / cartera, arriendo, corredor |
| `/propiedades/panel/pagos` | Cobros mensuales: el arrendatario avisa «ya pagué», el dueño o corredor confirma |
| `/propiedades/panel/mantenciones` | Reportes y seguimiento |
| `/propiedades/panel/rol` | Elegir cómo se usa (propietario / corredor) |

## Qué se conservó del proyecto original (y qué no)

Se quedó lo necesario para administrar un arriendo: propiedades, contrato de arriendo, pagos mensuales con confirmación,
mantenciones, relación propietario ↔ corredor (con comisión) y el acceso del arrendatario por invitación.

Se quitó: el CRM con tablero de estados (kanban), embudos y prospectos, calendario y WhatsApp, inspecciones, documentos y
firmas, mensajería interna, reajustes por IPC, proveedores y servicios básicos, marketplace y publicaciones, y la
administración por empresa. Los indicadores reemplazan al tablero de estados.

## Base de datos

Migración nueva: `prisma/migrations/20261129000000_propiedades` (5 tablas `prop_*`, con seguridad por filas activada igual que el
resto). Para aplicarla: `npm run db:migrate` (se ejecuta también en el build de producción).

## Reglas importantes

- El servicio filtra las lecturas y vuelve a comprobar permisos en cada mutación; las pantallas no son la defensa.
- El panel, el selector de rol y sus acciones requieren una cuenta activa y con correo verificado; la invitación comprueba esos mismos requisitos al vincular el arriendo.
- Un propietario solo ve lo suyo; un corredor ve lo suyo y lo que el dueño le asignó **y él aceptó**; un arrendatario solo su arriendo.
- El rol de arrendatario no se elige: se activa con el enlace de invitación (válido 30 días, se guarda solo su huella).
- Direcciones, nombres, correos y reportes libres se cifran con AES-256-GCM usando `DATA_ENCRYPTION_KEY`; los enlaces de invitación se guardan como hash y solo se consumen una vez.
- Si se indicó correo al crear el arriendo, solo una cuenta activa y verificada con ese correo puede aceptar la invitación.
- Los cobros se crean solos desde el mes en que se registra el arriendo (no inventa atrasos anteriores). «Atrasado» se deduce, no se guarda.

## Agregar o cambiar cosas

- Indicadores: `resumen()` en `lib/propiedades/servicio.ts`; su apariencia es `TarjetaKpi` en `components/propiedades/Piezas.tsx`.
- Lógica sin base de datos (fechas, atrasos, comisión): `lib/propiedades/calculo.ts`, con pruebas en `tests/propiedades.test.ts`.
- La portada se alimenta de `SECCIONES` en `lib/contenido.ts`.

## Pendiente a propósito

- Enviar el enlace de invitación por correo (hoy se copia y se envía a mano).
- Registro desde la invitación: tras crear la cuenta, la persona vuelve a abrir el mismo enlace.
