ALTER TABLE "UnidadProducto" ADD COLUMN "imei2" TEXT;
CREATE UNIQUE INDEX "UnidadProducto_imei2_key" ON "UnidadProducto"("imei2");
ALTER TABLE "UnidadProducto" ADD CONSTRAINT "UnidadProducto_imei2_format" CHECK ("imei2" IS NULL OR "imei2" ~ '^[0-9]{15}$');
ALTER TABLE "UnidadProducto" ADD CONSTRAINT "UnidadProducto_distinct_imeis" CHECK ("imei2" IS NULL OR "imei2" <> "imei");
-- Una restricción de exclusión impide reutilizar cualquiera de los dos IMEI,
-- incluso en registros simultáneos o ingresos realizados desde Compras.
CREATE FUNCTION public.inventory_imei_keys(first_imei text, second_imei text)
RETURNS int8multirange LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT int8multirange(int8range(first_imei::bigint, first_imei::bigint, '[]'), int8range(second_imei::bigint, second_imei::bigint, '[]'))
$$;
-- Se utiliza coalesce para representar equipos que solo tienen IMEI 1.
ALTER TABLE "UnidadProducto" ADD CONSTRAINT "UnidadProducto_all_imeis_unique"
EXCLUDE USING gist (public.inventory_imei_keys("imei", coalesce("imei2", "imei")) WITH &&);
