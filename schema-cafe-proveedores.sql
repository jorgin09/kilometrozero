-- =========================================================
-- Café KM0: datos de pago y crédito de los proveedores (fase 7)
-- Ejecutar una sola vez, completo, DESPUÉS de schema-cafe-compras.sql, en:
--   Supabase Dashboard -> SQL Editor
-- Los permisos ya existen: solo el dueño lee y edita a los proveedores.
-- =========================================================

alter table public.cafe_suppliers
  add column contact text check (length(contact) <= 80),
  add column tax_id text check (length(tax_id) <= 20), -- NIT
  add column payment_info text check (length(payment_info) <= 500), -- banco y cuenta
  -- Las compras por pagar vencen estos días después de la compra. null: sin fecha
  add column credit_days int check (credit_days between 1 and 365);
