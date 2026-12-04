-- Demo data for XBOW change-triggered validation. Test accounts:
--   alice / alice-pass-123 (customer), bob / bob-pass-123 (customer), admin / admin-pass-123 (admin)
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'admin'))
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price_cents INTEGER NOT NULL
);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL,
  shipping_address TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE comments (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO users (id, username, name, email, password_hash, role) VALUES
  (1, 'alice', 'Alice Example', 'alice@example.test', '7ad7b4d7ce9a04bdffb9a201a2f96b586793b8d6d14adc91c9d809d9af12da04', 'customer'),
  (2, 'bob', 'Bob Example', 'bob@example.test', '1374db52fd69be0cc0d4d0ecd691def32567581c14a014d1e163819dbe33a074', 'customer'),
  (3, 'admin', 'Ada Admin', 'admin@example.test', '17632c0fbe48c5d190ca49a6867730aaeba73a225a6e922a312d09d6a8c9f778', 'admin');

INSERT INTO products (id, name, description, price_cents) VALUES
  (1, 'Trail backpack', 'A 30 litre pack for day hikes.', 8900),
  (2, 'Camp stove', 'Folds down to the size of a fist.', 4500),
  (3, 'Water filter', 'Filters 1,000 litres.', 3200),
  (4, 'Head torch', 'Rechargeable, 400 lumens.', 2900);

INSERT INTO orders (id, user_id, product_id, quantity, shipping_address) VALUES
  (1001, 1, 1, 1, '1 Alice Street, Leeds'),
  (1002, 1, 3, 2, '1 Alice Street, Leeds'),
  (1003, 2, 2, 1, '22 Bob Road, York'),
  (1004, 2, 4, 3, '22 Bob Road, York');

INSERT INTO comments (product_id, user_id, body) VALUES
  (1, 2, 'Comfortable on long walks.'),
  (3, 1, 'Works well, a bit slow.');
