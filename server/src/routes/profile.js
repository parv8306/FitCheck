import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { protect } from "../middleware/auth.js";
import { calculateBodyDimensions } from "../utils/body-dimensions.js";

const router = Router();

router.get("/", protect, async (req, res) => {
  const profile = await prisma.bodyProfile.findUnique({ where: { userId: req.user.id } });
  if (!profile) return res.status(404).json({ error: "No body profile yet" });
  res.json({ profile });
});

const schema = z.object({
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(30).max(250),
  gender: z.enum(["male", "female", "neutral", "men", "women"]).default("neutral"),
  // Optional manual overrides — if set, used instead of auto-estimate
  chestCm: z.number().min(50).max(200).optional(),
  waistCm: z.number().min(40).max(200).optional(),
  hipCm: z.number().min(50).max(200).optional(),
  shoulderCm: z.number().min(20).max(80).optional(),
});

router.put("/", protect, async (req, res) => {
  try {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid profile data", details: parsed.error.flatten() });
    }
    const { heightCm, weightKg, gender, chestCm, waistCm, hipCm, shoulderCm } = parsed.data;
    const g = gender === "men" ? "male" : gender === "women" ? "female" : gender;
    const dims = calculateBodyDimensions({ heightCm, weightKg, gender: g });

    const measurements = {
      chestCm: chestCm ?? dims.chestCm,
      waistCm: waistCm ?? dims.waistCm,
      hipCm: hipCm ?? dims.hipCm,
      shoulderCm: shoulderCm ?? dims.shoulderCm,
    };

    const profile = await prisma.bodyProfile.upsert({
      where: { userId: req.user.id },
      create: {
        userId: req.user.id,
        heightCm,
        weightKg,
        gender: g,
        ...measurements,
      },
      update: {
        heightCm,
        weightKg,
        gender: g,
        ...measurements,
      },
    });
    res.json({ profile, estimated: dims });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save profile" });
  }
});

export default router;
