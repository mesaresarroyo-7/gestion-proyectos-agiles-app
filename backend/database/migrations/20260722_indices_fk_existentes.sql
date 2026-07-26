BEGIN;

CREATE INDEX IF NOT EXISTS idx_usuarios_proveedor
  ON usuarios(proveedor_id);
CREATE INDEX IF NOT EXISTS idx_kardex_usuario
  ON kardex(usuario_id);

COMMIT;
