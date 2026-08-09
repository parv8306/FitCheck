-- Add indexes for catalog list queries
CREATE INDEX "Product_active_idx" ON "Product"("active");
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
CREATE INDEX "Product_active_gender_idx" ON "Product"("active", "gender");
CREATE INDEX "Product_active_gender_categoryId_idx" ON "Product"("active", "gender", "categoryId");
CREATE INDEX "Product_active_createdAt_idx" ON "Product"("active", "createdAt");
