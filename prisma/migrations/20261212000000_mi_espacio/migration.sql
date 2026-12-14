-- Neife · «Mi espacio» de Inversión (requiere cuenta) y áreas de la cuenta.
-- Una cuenta puede usar una o varias áreas del sitio (inversión, casos legales, propiedades). Al crearla queda con el área
-- desde la que se registró; las demás se activan después con un clic. Las cuentas que ya existían quedan con las tres.

CREATE TABLE IF NOT EXISTS cuenta_areas (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  area       TEXT NOT NULL CHECK (area IN ('inversion', 'casos', 'propiedades')),
  origen     TEXT NOT NULL DEFAULT 'registro' CHECK (origen IN ('registro', 'activada', 'existente')),
  creado_en  TEXT NOT NULL DEFAULT ahora(),
  PRIMARY KEY (usuario_id, area)
);

INSERT INTO cuenta_areas (usuario_id, area, origen)
SELECT u.id, a.area, 'existente' FROM usuarios u CROSS JOIN (VALUES ('inversion'), ('casos'), ('propiedades')) AS a(area)
ON CONFLICT DO NOTHING;

-- Proyectos del usuario: un negocio, una importación o una exportación que avanza por etapas.
CREATE TABLE IF NOT EXISTS inv_proyectos (
  id          SERIAL PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre_enc  TEXT NOT NULL,
  tipo        TEXT NOT NULL CHECK (tipo IN ('negocio', 'importacion', 'exportacion')),
  oportunidad TEXT CHECK (oportunidad IS NULL OR length(oportunidad) <= 60),
  creado_en   TEXT NOT NULL DEFAULT ahora()
);
CREATE INDEX IF NOT EXISTS idx_inv_proyectos_usuario ON inv_proyectos (usuario_id);

-- Tareas de la ruta. «clave» identifica una tarea de la lista base («validacion.hablar-clientes») o una propia («x:<id>»).
CREATE TABLE IF NOT EXISTS inv_tareas (
  proyecto_id INTEGER NOT NULL REFERENCES inv_proyectos(id) ON DELETE CASCADE,
  clave       TEXT NOT NULL CHECK (length(clave) BETWEEN 1 AND 80),
  etapa       TEXT NOT NULL CHECK (etapa IN ('idea', 'validacion', 'formalizacion', 'financiamiento', 'primera_venta', 'crecimiento')),
  titulo_enc  TEXT,
  hecha_en    TEXT,
  nota_enc    TEXT,
  PRIMARY KEY (proyecto_id, clave)
);

-- Cálculos guardados de la calculadora de importación / exportación (datos cifrados).
CREATE TABLE IF NOT EXISTS inv_calculos (
  id          SERIAL PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  proyecto_id INTEGER REFERENCES inv_proyectos(id) ON DELETE SET NULL,
  tipo        TEXT NOT NULL CHECK (tipo IN ('importacion', 'exportacion')),
  titulo_enc  TEXT NOT NULL,
  datos_enc   TEXT NOT NULL,
  creado_en   TEXT NOT NULL DEFAULT ahora()
);
CREATE INDEX IF NOT EXISTS idx_inv_calculos_usuario ON inv_calculos (usuario_id);

ALTER TABLE public.cuenta_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_proyectos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_tareas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inv_calculos ENABLE ROW LEVEL SECURITY;
