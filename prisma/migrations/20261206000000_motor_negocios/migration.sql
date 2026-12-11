-- Neife Inversión · Motor de inteligencia de negocios.
-- Guarda negocios, estudios (cada cambio de supuestos es una versión nueva: nunca se sobrescribe), las estimaciones que
-- cada estudio hizo mes a mes y los resultados reales que la persona carga después. Con eso el motor compara lo
-- estimado contra lo que ocurrió y aprende del error. Montos en pesos chilenos; fechas como texto «AAAA-MM».

CREATE TABLE IF NOT EXISTS motor_negocios (
  id         SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre_enc TEXT NOT NULL,
  rubro      TEXT NOT NULL DEFAULT '' CHECK (length(rubro) <= 80),
  modo       TEXT NOT NULL DEFAULT 'nuevo' CHECK (modo IN ('nuevo', 'existente')),
  creado_en  TEXT NOT NULL DEFAULT ahora()
);
CREATE INDEX IF NOT EXISTS idx_motor_negocios_usuario ON motor_negocios (usuario_id);

-- Un estudio es inmutable: los supuestos y el resultado quedan cifrados tal como se calcularon, con la versión del algoritmo.
CREATE TABLE IF NOT EXISTS motor_estudios (
  id            SERIAL PRIMARY KEY,
  negocio_id    INTEGER NOT NULL REFERENCES motor_negocios(id) ON DELETE CASCADE,
  version       INTEGER NOT NULL CHECK (version >= 1),
  tipo          TEXT NOT NULL CHECK (tipo IN ('desde_cero', 'existente', 'expansion')),
  estado        TEXT NOT NULL CHECK (estado IN ('evidencia_insuficiente', 'no_recomendable', 'requiere_validacion', 'viable_condiciones', 'consistente')),
  algoritmo     TEXT NOT NULL,
  supuestos_enc TEXT NOT NULL,
  resultado_enc TEXT NOT NULL,
  creado_en     TEXT NOT NULL DEFAULT ahora(),
  UNIQUE (negocio_id, version)
);

-- Lo que el estudio estimó para cada mes y métrica (rango bajo–alto entre escenarios). Es lo que se compara con lo real.
CREATE TABLE IF NOT EXISTS motor_predicciones (
  id         SERIAL PRIMARY KEY,
  estudio_id INTEGER NOT NULL REFERENCES motor_estudios(id) ON DELETE CASCADE,
  metrica    TEXT NOT NULL CHECK (metrica IN ('ventas', 'costos_variables', 'costos_fijos', 'unidades', 'resultado')),
  periodo    TEXT NOT NULL CHECK (periodo ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  bajo       DOUBLE PRECISION NOT NULL,
  central    DOUBLE PRECISION NOT NULL,
  alto       DOUBLE PRECISION NOT NULL,
  UNIQUE (estudio_id, metrica, periodo)
);

-- Resultados reales cargados por la persona. Corregir un dato agrega una versión nueva; la anterior se conserva.
CREATE TABLE IF NOT EXISTS motor_reales (
  id         SERIAL PRIMARY KEY,
  negocio_id INTEGER NOT NULL REFERENCES motor_negocios(id) ON DELETE CASCADE,
  periodo    TEXT NOT NULL CHECK (periodo ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  metrica    TEXT NOT NULL CHECK (metrica IN ('ventas', 'costos_variables', 'costos_fijos', 'unidades')),
  valor      DOUBLE PRECISION NOT NULL CHECK (valor >= 0),
  version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  origen     TEXT NOT NULL DEFAULT 'manual' CHECK (origen IN ('manual', 'csv')),
  creado_en  TEXT NOT NULL DEFAULT ahora(),
  UNIQUE (negocio_id, periodo, metrica, version)
);
CREATE INDEX IF NOT EXISTS idx_motor_reales_negocio ON motor_reales (negocio_id, periodo);

-- Solo el servidor accede a estas tablas (igual que el resto de Neife).
ALTER TABLE public.motor_negocios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.motor_estudios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.motor_predicciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.motor_reales ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.motor_negocios, public.motor_estudios, public.motor_predicciones, public.motor_reales FROM anon, authenticated;
