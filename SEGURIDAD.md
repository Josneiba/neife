# Cambios de seguridad

## Integrado

- Las sesiones incluyen la versión vigente de la cuenta. Restablecer una contraseña, usar `npm run cambiar-clave` o actualizar una cuenta existente con `npm run crear-admin` incrementa esa versión e invalida sus sesiones anteriores.
- La migración `20261119000000_sesion_version` agrega la versión con valor inicial `0`, por lo que las sesiones ya emitidas siguen funcionando hasta que se cambie la contraseña o los privilegios de la cuenta.
- Las conexiones a bases remotas usan TLS con validación de certificado por defecto. Los parámetros `sslmode` y `ssl` del URL se normalizan para que no desactiven esa verificación. `DB_TLS_PERMITIR_NO_VALIDO=1` permite explícitamente omitirla; no debe activarse en producción. Las conexiones locales de loopback y socket local no requieren TLS.
- La migración `20261128000000_secure_public_tables` activa RLS y revoca los permisos directos de `anon` y `authenticated` sobre `resenas`. La revisión de la base Supabase encontró esa tabla como la única tabla pública sin RLS; la aplicación accede a ella mediante el servidor.
- Verificación posterior en Supabase: no quedan tablas públicas con RLS desactivado ni políticas RLS públicas; `anon` y `authenticated` no tienen permisos directos sobre `resenas`.
- `proxy.ts` emite una CSP por solicitud con nonce para scripts y `strict-dynamic`, eliminando `unsafe-inline` de `script-src`. Esto requiere renderizado dinámico de las páginas y desactiva su prerender/ISR para poder asignar un nonce nuevo en cada respuesta.
- Los registros de cliente y asesor ahora tienen un límite compartido por correo de cinco intentos por hora, además del límite existente por IP. En la tabla de rate limiting se almacena una huella HMAC del correo, no la dirección en claro.

## Pruebas y alcance

El ZIP recibido reporta pruebas activas de autenticación, acceso entre cuentas, CSRF, inyección SQL, XSS, archivos, ReDoS, cifrado y cabeceras. Ese informe se recibió como referencia y no se reprodujo independientemente en este checkout. Las pruebas locales cubren la aceptación e invalidación de sesiones y las opciones TLS; la CSP se verificó con respuestas HTTP del build de producción.

`style-src` conserva `unsafe-inline` porque la aplicación usa atributos de estilo React en numerosas pantallas, algunos con valores dinámicos. Quitarlo sin reemplazar esos estilos rompería presentación y componentes; los estilos no ejecutan JavaScript. La siguiente mejora sería migrarlos a clases/variables CSS y después retirar ese permiso.

Antes de desplegar, aplica las migraciones pendientes con `npm run db:migrate` y valida la compilación de producción.
