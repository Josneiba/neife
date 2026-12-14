/**
 * Interruptor de la creación de cuentas. Mientras el sitio no esté formalizado queda cerrado: quien ya tiene cuenta puede
 * ingresar, pero nadie nuevo puede crearla. Para abrirlo: NEIFE_REGISTRO_ABIERTO=1 en el entorno (y volver a desplegar).
 */
export const registroAbierto = (): boolean => ["1", "true", "si", "sí"].includes((process.env.NEIFE_REGISTRO_ABIERTO ?? "").trim().toLowerCase());

export const MENSAJE_REGISTRO_CERRADO = "La creación de cuentas aún no está habilitada. Estamos terminando de formalizar el sitio; vuelve pronto.";
