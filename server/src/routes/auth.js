import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "../config/db.js";
import { getGoogleClientId } from "../config/env.js";
import { protect, signToken } from "../middleware/auth.js";

const router = Router();

const credsSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email(),
  password: z.string().min(6),
});

const googleSchema = z.object({
  credential: z.string().min(10),
});

const userSelect = { id: true, name: true, email: true, role: true, imageUrl: true };

function getGoogleClient() {
  const clientId = getGoogleClientId();
  if (!clientId) return null;
  return new OAuth2Client(clientId);
}

router.post("/register", async (req, res) => {
  try {
    const parsed = credsSchema.safeParse(req.body);
    if (!parsed.success || !parsed.data.name) {
      return res.status(400).json({ error: "Name, email, and password (6+) required" });
    }
    const { name, email, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) return res.status(409).json({ error: "Email already registered" });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash,
        role: "user",
      },
      select: userSelect,
    });
    const token = signToken(user);
    res.status(201).json({ user, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const parsed = credsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Email and password required" });
    }
    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    if (!user.passwordHash) {
      return res.status(401).json({ error: "This account uses Google sign-in" });
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const safe = { id: user.id, name: user.name, email: user.email, role: user.role, imageUrl: user.imageUrl };
    res.json({ user: safe, token: signToken(safe) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.post("/google", async (req, res) => {
  try {
    const parsed = googleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Google credential required" });
    }

    const googleClient = getGoogleClient();
    if (!googleClient) {
      return res.status(503).json({ error: "Google sign-in is not configured on the server" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: parsed.data.credential,
      audience: getGoogleClientId(),
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.sub) {
      return res.status(401).json({ error: "Invalid Google token" });
    }

    const email = payload.email.toLowerCase();
    const googleId = payload.sub;
    const name = payload.name?.trim() || email.split("@")[0];
    const imageUrl = payload.picture || null;

    let user = await prisma.user.findUnique({ where: { googleId } });

    if (!user) {
      const byEmail = await prisma.user.findUnique({ where: { email } });
      if (byEmail) {
        if (byEmail.googleId && byEmail.googleId !== googleId) {
          return res.status(409).json({ error: "Email is linked to a different Google account" });
        }
        user = await prisma.user.update({
          where: { id: byEmail.id },
          data: {
            googleId,
            imageUrl: imageUrl ?? byEmail.imageUrl,
            name: byEmail.name || name,
          },
          select: userSelect,
        });
      } else {
        user = await prisma.user.create({
          data: {
            name,
            email,
            googleId,
            imageUrl,
            role: "user",
          },
          select: userSelect,
        });
      }
    } else if (imageUrl && user.imageUrl !== imageUrl) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { imageUrl },
        select: userSelect,
      });
    }

    const token = signToken(user);
    res.json({ user, token });
  } catch (err) {
    console.error(err);
    res.status(401).json({ error: "Google sign-in failed" });
  }
});

router.get("/me", protect, async (req, res) => {
  const profile = await prisma.bodyProfile.findUnique({ where: { userId: req.user.id } });
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: userSelect,
  });
  res.json({ user, hasProfile: Boolean(profile) });
});

export default router;
