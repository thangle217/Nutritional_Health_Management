BEGIN;
SET search_path = nutrition, public;

-- Fix swapped sugar_g / sodium_mg / cholesterol_mg values for "Canh bí đao nấu thịt nạc" seeded in V6
-- (250 ml winter melon pork soup: sugar_g = 2.5g, sodium_mg = 210mg, cholesterol_mg = 16mg)
UPDATE nutrition.food_version
SET sugar_g = 2.500,
    sodium_mg = 210.000,
    cholesterol_mg = 16.000
WHERE id = '95200000-0000-4000-8000-000000000008'
  AND sugar_g = 210.000;

COMMIT;
