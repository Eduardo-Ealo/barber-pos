-- Datos de prueba. Ejecutar UNA sola vez sobre una base recién creada con schema.sql.
-- Los usuarios demo (admin, cajero, barbero) se crean con:  npm run seed:users -- <contraseña>
-- La cuenta global se crea por separado con: npm run create:superadmin
SET NAMES utf8mb4;

INSERT INTO barbershops (name, slug, phone, address)
VALUES ('Barbería Demo', 'barberia-1', '3000000000', 'Cartagena, Bolívar');
SET @shop_id = LAST_INSERT_ID();

-- Categorías de servicios
INSERT INTO service_categories (barbershop_id, name) VALUES (@shop_id, 'Cortes');
SET @cat_cortes = LAST_INSERT_ID();
INSERT INTO service_categories (barbershop_id, name) VALUES (@shop_id, 'Barba');
SET @cat_barba = LAST_INSERT_ID();
INSERT INTO service_categories (barbershop_id, name) VALUES (@shop_id, 'Combos');
SET @cat_combos = LAST_INSERT_ID();
INSERT INTO service_categories (barbershop_id, name) VALUES (@shop_id, 'Estética');
SET @cat_estetica = LAST_INSERT_ID();

-- Servicios
INSERT INTO services (barbershop_id, category_id, name, duration_minutes, price) VALUES
  (@shop_id, @cat_cortes,   'Corte clásico',        30, 20000),
  (@shop_id, @cat_cortes,   'Degradado',            40, 25000),
  (@shop_id, @cat_barba,    'Barba',                20, 15000),
  (@shop_id, @cat_combos,   'Corte + Barba',        60, 35000),
  (@shop_id, @cat_estetica, 'Perfilado de cejas',   10,  8000);

-- Categorías de productos
INSERT INTO product_categories (barbershop_id, name) VALUES (@shop_id, 'Styling');
SET @pcat_styling = LAST_INSERT_ID();
INSERT INTO product_categories (barbershop_id, name) VALUES (@shop_id, 'Barba');
SET @pcat_barba = LAST_INSERT_ID();

-- Productos
INSERT INTO products (barbershop_id, category_id, name, price, cost, stock, min_stock) VALUES
  (@shop_id, @pcat_styling, 'Cera mate',          30000, 18000, 12, 5),
  (@shop_id, @pcat_styling, 'Pomada brillante',   28000, 16000,  3, 5),
  (@shop_id, @pcat_barba,   'Aceite de barba',    35000, 20000,  8, 4),
  (@shop_id, @pcat_barba,   'After shave',        25000, 14000,  2, 4);

-- Todo stock inicial queda registrado como movimiento (auditoría desde el día 1)
INSERT INTO stock_movements (barbershop_id, product_id, type, quantity, stock_after, reason)
SELECT barbershop_id, id, 'in', stock, stock, 'Stock inicial'
FROM products
WHERE barbershop_id = @shop_id;