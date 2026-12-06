import { z } from "zod";

const text = z.string().trim().min(1).max(160),
  optional = z.string().trim().max(500).default("");

export const schemas: Record<string, z.AnyZodObject> = {
  products: z.object({
    code: text,
    name: text,
    model: optional,
    color: optional,
    ram: z.union([z.literal(""), z.string().trim().regex(/^\d+(?:\.\d+)? GB$/)]).optional(),
    storage: optional,
    initialImei: z
      .string()
      .regex(/^\d{15}$/, "IMEI: 15 digitos.")
      .optional(),
    initialLocationId: z.string().optional(),
    initialImei2: z.string().regex(/^\d{15}$/, "IMEI 2: 15 dígitos.").optional(),
    initialQuantity: z.coerce.number().int().min(0).max(100000).optional(),
    description: optional,
    categoryId: text,
    brandId: text,
    minStock: z.coerce.number().int().min(0).max(100000),
    serialized: z.boolean().default(true),
    image: z
      .union([
        z.literal(""),
        z.string().regex(/^\/api\/product-images\/[a-f0-9-]{36}\.(jpg|png|webp)$/),
        z.string().regex(/^\/assets\/products\/accessories\/[a-z0-9-]+\.(png|jpg|webp)$/),
        z
          .string()
          .url()
          .refine((v) => /^https?:\/\//.test(v)),
      ])
      .default(""),
    active: z.boolean().default(true),
  }),

  categories: z.object({ name: text, active: z.boolean().default(true) }),
  brands: z.object({ name: text, active: z.boolean().default(true) }),

  suppliers: z.object({
    ruc: z.string().regex(/^\d{11}$/, "RUC: 11 dígitos."),
    name: text,
    commercialName: optional,
    phone: optional,
    email: z.union([z.literal(""), z.string().email()]).default(""),
    address: optional,
    active: z.boolean().default(true),
  }),

  users: z.object({
    name: text,
    surname: optional,
    dni: z.union([z.string().regex(/^\d{8}$/), z.null()]).optional(),
    username: text,
    email: z.string().email(),
    password: z.string().min(12).max(128).optional(),
    roleId: text,
    locationId: z.string().nullable(),
    active: z.boolean().default(true),
    blocked: z.boolean().default(false),
  }),

  settings: z.object({
    name: text,
    ruc: z.union([z.literal(""), z.string().regex(/^\d{11}$/)]),
    address: optional,
    phone: optional,
    email: z.union([z.literal(""), z.string().email()]),
    logo: z.union([z.literal(""), z.string().url()]),
    minStock: z.coerce.number().int().min(0),
    documentPrefix: z.string().regex(/^[A-Z0-9-]{1,12}$/),
    allowStoreTransfers: z.boolean(),
    maxDiscountPercent: z.coerce.number().min(0).max(100),
  }),

  stores: z.object({
    name: text,
    address: text,
    active: z.boolean(),
    manager: optional,
  }),
};

export const line = z.object({
  productId: text,
  quantity: z.coerce.number().int().min(1).max(10000),
  unitIds: z.array(text).max(1000).default([]),
});

export const transferSchema = z.object({
  originId: text,
  destinationId: text,
  notes: optional,
  lines: z.array(line).min(1).max(100),
});



