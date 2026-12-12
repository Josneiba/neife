-- El motor funciona sin cuenta: un negocio pertenece a una cuenta (usuario_id) o a un visitante (cookie firmada).
ALTER TABLE motor_negocios ALTER COLUMN usuario_id DROP NOT NULL;
ALTER TABLE motor_negocios ADD COLUMN IF NOT EXISTS visitante TEXT CHECK (visitante IS NULL OR length(visitante) <= 64);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'motor_negocios_un_dueno') THEN
    ALTER TABLE motor_negocios ADD CONSTRAINT motor_negocios_un_dueno CHECK ((usuario_id IS NOT NULL) <> (visitante IS NOT NULL));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_motor_negocios_visitante ON motor_negocios (visitante) WHERE visitante IS NOT NULL;
