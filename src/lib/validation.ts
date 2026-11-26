import { z } from "zod";
import { cleanText } from "./text";

const text = (min: number, max: number) =>
  z.string().transform(cleanText).pipe(z.string().min(min, `Must be at least ${min} characters.`).max(max, `Must be at most ${max} characters.`));
const optionalText = (max: number) => z.string().max(max).transform(cleanText).default("");

export const usernameSchema = z
  .string()
  .transform((s) => s.trim().toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9_]{3,24}$/, "Username: 3–24 characters, letters, numbers or underscore."));

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  username: usernameSchema,
  displayName: text(1, 40),
  password: z.string().min(8, "Password must be at least 8 characters.").max(72, "Password must be at most 72 characters."),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(72),
});

export const profileSchema = z.object({
  displayName: text(1, 40),
  bio: optionalText(280),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(8, "Password must be at least 8 characters.").max(72),
});

export const ATMOSPHERES = ["NEON", "VERDANT", "ABYSS", "ARID", "CELESTIAL", "FROZEN", "EMBER", "SPECTRAL"] as const;
export const THEMES = ["skyline", "ruins", "dunes", "orbital", "depths"] as const;
export type Atmosphere = (typeof ATMOSPHERES)[number];
export type SceneTheme = (typeof THEMES)[number];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #7FE7EB.");

export const paletteSchema = z.object({ bg: hex, surface: hex, primary: hex, accent: hex, ink: hex });

export const locationInputSchema = z.object({
  id: z.string().max(64).optional(),
  name: text(1, 60),
  description: optionalText(800),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

export const worldInputSchema = z.object({
  name: text(3, 60),
  tagline: optionalText(100),
  description: optionalText(2000),
  atmosphere: z.enum(ATMOSPHERES),
  theme: z.enum(THEMES),
  palette: paletteSchema,
  loreEntries: z.array(z.object({ title: text(1, 80), body: text(1, 1200) })).max(12),
  locations: z.array(locationInputSchema).max(16),
});
export type WorldInput = z.infer<typeof worldInputSchema>;

export const journalSchema = z.object({
  title: text(1, 120),
  body: z.string().max(8000).transform(cleanText).default(""),
});

export const reportSchema = z.object({ reason: text(10, 500) });

export const solveSchema = z.object({
  answer: z.string().min(1).max(64),
  linkA: z.string().min(1).max(64),
  linkB: z.string().min(1).max(64),
});

export const coordinateSchema = z.object({ coordinates: z.string().min(3).max(64) });

export const worldListQuerySchema = z.object({
  q: z.string().max(80).optional().default(""),
  atmosphere: z.enum(ATMOSPHERES).optional(),
  sort: z.enum(["newest", "popular"]).optional().default("newest"),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(48).optional().default(12),
});

export const adminReportActionSchema = z.object({ action: z.enum(["dismiss", "unpublish"]) });
