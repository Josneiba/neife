-- Neife Propiedades: administración de arriendos para propietarios, arrendatarios y corredores.
-- Fechas como texto ISO (YYYY-MM-DD) y montos en pesos chilenos enteros, igual que el resto de Neife.

-- Roles que una persona activa dentro de Propiedades (puede tener más de uno).
CREATE TABLE IF NOT EXISTS prop_cuentas (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  rol        TEXT NOT NULL CHECK (rol IN ('propietario', 'arrendatario', 'corredor')),
  creado_en  TEXT NOT NULL DEFAULT ahora(),
  PRIMARY KEY (usuario_id, rol)
);

CREATE TABLE IF NOT EXISTS prop_propiedades (
  id                 SERIAL PRIMARY KEY,
  propietario_id     INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  propietario_nombre_enc TEXT NOT NULL DEFAULT '',
  corredor_id        INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  corredor_estado    TEXT NOT NULL DEFAULT '' CHECK (corredor_estado IN ('', 'pendiente', 'activo')),
  comision_pct       INTEGER NOT NULL DEFAULT 0 CHECK (comision_pct >= 0 AND comision_pct <= 30),
  nombre_enc         TEXT NOT NULL,
  direccion_enc      TEXT NOT NULL,
  comuna_enc         TEXT NOT NULL DEFAULT '',
  tipo               TEXT NOT NULL DEFAULT 'departamento' CHECK (tipo IN ('departamento', 'casa', 'oficina', 'local', 'bodega', 'estacionamiento', 'otro')),
  renta_objetivo     INTEGER NOT NULL DEFAULT 0 CHECK (renta_objetivo >= 0 AND renta_objetivo <= 100000000),
  archivada          INTEGER NOT NULL DEFAULT 0,
  creado_en          TEXT NOT NULL DEFAULT ahora()
);
CREATE INDEX IF NOT EXISTS idx_prop_propiedades_propietario ON prop_propiedades (propietario_id);
CREATE INDEX IF NOT EXISTS idx_prop_propiedades_corredor ON prop_propiedades (corredor_id);

CREATE TABLE IF NOT EXISTS prop_arriendos (
  id                  SERIAL PRIMARY KEY,
  propiedad_id        INTEGER NOT NULL REFERENCES prop_propiedades(id) ON DELETE CASCADE,
  arrendatario_id     INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  arrendatario_nombre_enc TEXT NOT NULL,
  arrendatario_email_enc  TEXT NOT NULL DEFAULT '',
  renta               INTEGER NOT NULL CHECK (renta > 0 AND renta <= 100000000),
  dia_pago            INTEGER NOT NULL DEFAULT 5 CHECK (dia_pago >= 1 AND dia_pago <= 28),
  inicio              TEXT NOT NULL,
  termino             TEXT NOT NULL,
  garantia            INTEGER NOT NULL DEFAULT 0 CHECK (garantia >= 0 AND garantia <= 100000000),
  estado              TEXT NOT NULL DEFAULT 'vigente' CHECK (estado IN ('vigente', 'terminado')),
  token_hash          TEXT NOT NULL DEFAULT '',
  token_vence         TEXT NOT NULL DEFAULT '',
  creado_en           TEXT NOT NULL DEFAULT ahora()
);
CREATE INDEX IF NOT EXISTS idx_prop_arriendos_propiedad ON prop_arriendos (propiedad_id, estado);
CREATE INDEX IF NOT EXISTS idx_prop_arriendos_arrendatario ON prop_arriendos (arrendatario_id);
-- Una propiedad tiene a lo más un arriendo vigente.
CREATE UNIQUE INDEX IF NOT EXISTS uq_prop_arriendo_vigente ON prop_arriendos (propiedad_id) WHERE estado = 'vigente';

CREATE TABLE IF NOT EXISTS prop_pagos (
  id           SERIAL PRIMARY KEY,
  arriendo_id  INTEGER NOT NULL REFERENCES prop_arriendos(id) ON DELETE CASCADE,
  periodo      TEXT NOT NULL,
  monto        INTEGER NOT NULL CHECK (monto > 0),
  vence        TEXT NOT NULL,
  estado       TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'informado', 'pagado')),
  informado_en TEXT NOT NULL DEFAULT '',
  pagado_en    TEXT NOT NULL DEFAULT '',
  UNIQUE (arriendo_id, periodo)
);
CREATE INDEX IF NOT EXISTS idx_prop_pagos_periodo ON prop_pagos (periodo, estado);

CREATE TABLE IF NOT EXISTS prop_mantenciones (
  id            SERIAL PRIMARY KEY,
  propiedad_id  INTEGER NOT NULL REFERENCES prop_propiedades(id) ON DELETE CASCADE,
  reportada_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  titulo_enc    TEXT NOT NULL,
  detalle_enc   TEXT NOT NULL DEFAULT '',
  urgencia      TEXT NOT NULL DEFAULT 'normal' CHECK (urgencia IN ('normal', 'urgente')),
  estado        TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'en_curso', 'resuelta')),
  costo         INTEGER CHECK (costo IS NULL OR (costo >= 0 AND costo <= 100000000)),
  creado_en     TEXT NOT NULL DEFAULT ahora(),
  resuelta_en   TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_prop_mantenciones_propiedad ON prop_mantenciones (propiedad_id, estado);

-- Solo el servidor accede a estas tablas (igual que el resto de Neife).
ALTER TABLE public.prop_cuentas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prop_propiedades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prop_arriendos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prop_pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prop_mantenciones ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.prop_cuentas, public.prop_propiedades, public.prop_arriendos, public.prop_pagos, public.prop_mantenciones FROM anon, authenticated;
