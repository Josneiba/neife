-- Neife Inversión · Motor de descubrimiento de oportunidades.
-- Guarda las oportunidades que el motor encuentra a partir de fuentes públicas (con sus enlaces de respaldo),
-- el estado de cada búsqueda (la «frontera» que se recorre por rotación) y el registro de cada corrida.
-- Solo se guardan títulos, enlaces, fuentes y fechas públicas: nunca el texto de las notas ni datos de personas.
-- Fechas en milisegundos desde 1970 (BIGINT).

CREATE TABLE IF NOT EXISTS desc_hallazgos (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE CHECK (length(slug) <= 100),
  clave            TEXT NOT NULL UNIQUE CHECK (length(clave) <= 200),
  origen           TEXT NOT NULL CHECK (origen IN ('catalogo', 'emergente')),
  sector           TEXT NOT NULL,
  categoria        TEXT NOT NULL,
  patron           TEXT,
  arquetipo        TEXT NOT NULL,
  titulo           TEXT NOT NULL,
  resumen          TEXT NOT NULL,
  tema             TEXT NOT NULL,
  mecanismo        TEXT NOT NULL,
  angulos          TEXT NOT NULL DEFAULT '[]',
  evidencias       TEXT NOT NULL DEFAULT '[]',
  desglose         TEXT NOT NULL DEFAULT '{}',
  puntaje          DOUBLE PRECISION NOT NULL DEFAULT 0,
  fuerza           TEXT NOT NULL DEFAULT 'ninguna',
  respaldada       BOOLEAN NOT NULL DEFAULT FALSE,
  n_medios         INTEGER NOT NULL DEFAULT 0,
  tipos            TEXT NOT NULL DEFAULT ',',
  primera_vez      BIGINT NOT NULL,
  ultima_vez       BIGINT NOT NULL,
  ultima_evidencia BIGINT,
  puntuado_en      BIGINT NOT NULL DEFAULT 0,
  estado           TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'archivado'))
);
CREATE INDEX IF NOT EXISTS idx_desc_hallazgos_listado ON desc_hallazgos (estado, puntaje DESC);
CREATE INDEX IF NOT EXISTS idx_desc_hallazgos_nuevos ON desc_hallazgos (estado, primera_vez DESC);
CREATE INDEX IF NOT EXISTS idx_desc_hallazgos_puntuado ON desc_hallazgos (puntuado_en) WHERE estado = 'activo';

CREATE TABLE IF NOT EXISTS desc_frontera (
  clave           TEXT PRIMARY KEY CHECK (length(clave) <= 200),
  clase           TEXT NOT NULL,
  ultima          BIGINT NOT NULL DEFAULT 0,
  corridas        INTEGER NOT NULL DEFAULT 0,
  hallazgos       INTEGER NOT NULL DEFAULT 0,
  fallos          INTEGER NOT NULL DEFAULT 0,
  reservada_hasta BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS desc_corridas (
  id          SERIAL PRIMARY KEY,
  origen      TEXT NOT NULL CHECK (origen IN ('cron', 'usuario', 'manual')),
  inicio      BIGINT NOT NULL,
  fin         BIGINT,
  consultas   INTEGER NOT NULL DEFAULT 0,
  fallidas    INTEGER NOT NULL DEFAULT 0,
  leidas      INTEGER NOT NULL DEFAULT 0,
  nuevos      INTEGER NOT NULL DEFAULT 0,
  actualizados INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_desc_corridas_fin ON desc_corridas (fin DESC);

-- Solo el servidor accede a estas tablas (igual que el resto de Neife).
ALTER TABLE public.desc_hallazgos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.desc_frontera ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.desc_corridas ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.desc_hallazgos, public.desc_frontera, public.desc_corridas FROM anon, authenticated;
