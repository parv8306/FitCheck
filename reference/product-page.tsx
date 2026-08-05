// ─────────────────────────────────────────────────────────
// src/app/shop/[productId]/page.tsx
// Product detail + fit report, computed server-side directly
// via Prisma + the scoring engine (no self-fetch round trip).
// ─────────────────────────────────────────────────────────

import { notFound } from "next/navigation";
import { PrismaClient } from "@prisma/client";
import { recommendSize, type UserMeasurements } from "@/lib/fit-scoring";
import { FitReport } from "@/components/FitReport";
import { getCurrentUser } from "@/lib/auth"; // adjust to your existing session helper

const prisma = new PrismaClient();

export default async function ProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { brand: true },
  });
  if (!product) notFound();

  const sizeChart = await prisma.sizeChart.findUnique({
    where: {
      brandId_category: {
        brandId: product.brandId,
        category: product.category,
      },
    },
    include: { entries: true },
  });

  const user = await getCurrentUser();
  const measurements = user
    ? await prisma.userMeasurement.findUnique({ where: { userId: user.id } })
    : null;

  let recommended = null;
  let allSizes: ReturnType<typeof recommendSize> = [];

  if (sizeChart && measurements) {
    const userInput: UserMeasurements = {
      chest: measurements.chest,
      waist: measurements.waist,
      hip: measurements.hip,
      shoulder: measurements.shoulder,
    };
    allSizes = recommendSize(userInput, sizeChart.entries, product.category);
    recommended = allSizes[0] ?? null;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div>
        <div className="text-sm text-gray-400">{product.brand.name}</div>
        <h1 className="text-2xl font-semibold text-gray-900">{product.name}</h1>
        {product.description && (
          <p className="text-gray-600 mt-1">{product.description}</p>
        )}
        {product.price && (
          <div className="text-lg font-medium text-gray-900 mt-2">₹{product.price}</div>
        )}
      </div>

      {!measurements ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-700 text-sm">
          Complete your body measurements in onboarding to see your fit score for this item.
        </div>
      ) : !sizeChart ? (
        <div className="rounded-xl border border-gray-200 p-4 text-gray-500 text-sm">
          This brand doesn&apos;t have a size chart on file yet.
        </div>
      ) : (
        <FitReport
          productName={product.name}
          brandName={product.brand.name}
          recommended={recommended}
          allSizes={allSizes}
        />
      )}
    </div>
  );
}
