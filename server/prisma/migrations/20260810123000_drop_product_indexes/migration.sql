-- Drop indexes added by reverted migration 20260810120000_product_indexes
DROP INDEX IF EXISTS "Product_active_createdAt_idx";
DROP INDEX IF EXISTS "Product_active_gender_categoryId_idx";
DROP INDEX IF EXISTS "Product_active_gender_idx";
DROP INDEX IF EXISTS "Product_categoryId_idx";
DROP INDEX IF EXISTS "Product_active_idx";

-- Clean up migration history for the reverted migration (if it was applied)
DELETE FROM "_prisma_migrations"
WHERE migration_name = '20260810120000_product_indexes';
