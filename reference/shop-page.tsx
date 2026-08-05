// ─────────────────────────────────────────────────────────
// src/app/shop/page.tsx
// Replaces the old ASOS/Best Buy live-feed shop page.
// Lists your own seeded catalog.
// ─────────────────────────────────────────────────────────

import Link from "next/link";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export default async function ShopPage() {
  const products = await prisma.product.findMany({
    include: { brand: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Shop</h1>

      {products.length === 0 ? (
        <p className="text-gray-500">
          No products yet — run <code className="bg-gray-100 px-1 rounded">npm run db:seed</code> to add sample items.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {products.map((product) => (
            <Link
              key={product.id}
              href={`/shop/${product.id}`}
              className="rounded-xl border border-gray-200 p-4 hover:border-gray-400 transition-colors"
            >
              <div className="aspect-square bg-gray-100 rounded-lg mb-3 flex items-center justify-center text-gray-300 text-sm">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover rounded-lg" />
                ) : (
                  "No image"
                )}
              </div>
              <div className="text-xs text-gray-400">{product.brand.name}</div>
              <div className="font-medium text-gray-900">{product.name}</div>
              {product.price && (
                <div className="text-sm text-gray-600 mt-1">₹{product.price}</div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
