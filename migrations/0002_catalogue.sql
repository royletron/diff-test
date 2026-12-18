-- The full catalogue, with the details the shop pages show.
ALTER TABLE products ADD COLUMN category TEXT NOT NULL DEFAULT 'Gear';
ALTER TABLE products ADD COLUMN tagline TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN emoji TEXT NOT NULL DEFAULT '🎒';

UPDATE products SET category = 'Packs', emoji = '🎒', tagline = 'Light, tough and big enough for a long day out.',
  description = 'A 30 litre pack for day hikes, with a ventilated back panel, hip-belt pockets and a stowaway rain cover. Made from recycled ripstop that shrugs off brambles and rock.'
  WHERE id = 1;
UPDATE products SET category = 'Cook', emoji = '🔥', tagline = 'Boils a litre in three and a half minutes.',
  description = 'Folds down to the size of a fist and screws straight onto a standard gas canister. Piezo ignition, a wide pot support and a simmer control that actually simmers.'
  WHERE id = 2;
UPDATE products SET category = 'Water', emoji = '💧', tagline = 'Drink straight from the stream.',
  description = 'Filters 1,000 litres to 0.1 microns, removing bacteria and protozoa. Squeeze it, screw it onto a bottle or hang it as a gravity system at camp.'
  WHERE id = 3;
UPDATE products SET category = 'Light', emoji = '🔦', tagline = 'Rechargeable, 400 lumens, red night mode.',
  description = 'Rechargeable over USB-C, with 400 lumens on full and a red mode that keeps your night vision. Runs for 40 hours on low, so it lasts a long weekend.'
  WHERE id = 4;

INSERT INTO products (id, name, description, price_cents, category, tagline, emoji) VALUES
  (5, 'Summit 45 rucksack', 'A 45 litre pack for multi-day trips, with an adjustable back length, a lid that converts to a daypack and a weight of just 1.3 kg.', 14900, 'Packs', 'Built for hut-to-hut weekends.', '🏔️'),
  (6, 'Ridge two-person tent', 'A freestanding tent that pitches in five minutes, with two porches, two doors and a 3,000 mm flysheet. Packs down to 2.1 kg.', 27900, 'Sleep', 'Room for two, and their boots.', '⛺'),
  (7, 'Down sleeping bag', '650 fill-power responsibly sourced down, comfortable to -2°C. Compresses to the size of a loaf of bread.', 18900, 'Sleep', 'Warm to -2°C, packs like a loaf.', '🛌'),
  (8, 'Insulated sleeping mat', 'An inflatable mat with an R-value of 4.2 for three-season use. Inflates in twelve breaths with the pump sack included.', 8900, 'Sleep', 'Twelve breaths to a good night.', '🌙'),
  (9, 'Titanium pot set', 'A 900 ml pot and lid that doubles as a frying pan, weighing 140 g. Your stove and a gas canister nest inside.', 5400, 'Cook', 'Everything nests inside.', '🍲'),
  (10, 'Insulated flask', 'Keeps coffee hot for 12 hours and water cold for 24. Leak-proof lid that doubles as a cup.', 2800, 'Cook', 'Hot coffee at the summit.', '☕'),
  (11, 'Collapsible bottle', 'A one litre soft bottle that rolls up when empty. Fits the water filter thread.', 1400, 'Water', 'Rolls up to nothing.', '🧴'),
  (12, 'Waterproof shell jacket', 'A three-layer waterproof with pit zips, a helmet-compatible hood and taped seams. Packs into its own chest pocket.', 21900, 'Clothing', 'For the days that really matter.', '🧥'),
  (13, 'Merino base layer', '100% merino wool that stays warm when wet and doesn''t smell after a week on the trail.', 6500, 'Clothing', 'Still fresh on day five.', '🧶'),
  (14, 'Walking socks, two pairs', 'Cushioned merino blend socks with a seamless toe. Lifetime guarantee: if they wear out, we''ll replace them.', 2400, 'Clothing', 'Guaranteed for life.', '🧦'),
  (15, 'Trekking poles', 'Carbon fibre poles with cork grips and quick-lock adjusters. Fold down to 38 cm for the bus home.', 9900, 'Gear', 'Save your knees on the descent.', '🥢'),
  (16, 'Map and compass kit', 'A baseplate compass with a declination adjustment, a waterproof map case and a pocket guide to navigation.', 3600, 'Gear', 'For when the signal drops.', '🧭');

INSERT INTO comments (product_id, user_id, body) VALUES
  (6, 1, 'Survived a stormy night on Dartmoor without a drop inside.'),
  (12, 2, 'Properly waterproof. Wore it up Helvellyn in sideways rain.'),
  (7, 1, 'Toasty in early spring, and squashes into a tiny stuff sack.'),
  (10, 2, 'Coffee was still too hot to drink at the top.');
