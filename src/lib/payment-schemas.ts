import { z } from "zod";

const ownership = { intentId: z.string().uuid(), accessProof: z.string().regex(/^[a-f0-9]{64}$/) };

const createMercadoPagoOrder = z.object({
  ...ownership,
  giftId: z.string().uuid().nullable().optional(),
  customAmount: z.number().finite().min(1).max(100000).optional(),
  kind: z.enum(["gift", "contribution"]),
  guestName: z.string().trim().min(2, "Informe seu nome").max(120),
  guestEmail: z.string().trim().email("Informe um e-mail válido").max(160),
  guestMessage: z.string().trim().max(600).optional(),
  clientOrigin: z.string().url().max(256).optional(),
}).strict();

const verifyMercadoPagoOrder = z.object({
  ...ownership,
  ref: z.string().trim().min(4).max(64),
}).strict();

const createTransparentPix = z.object({
  ...ownership,
  giftId: z.string().uuid().nullable().optional(),
  customAmount: z.number().finite().min(1).max(100000).optional(),
  kind: z.enum(["gift", "contribution"]),
  guestName: z.string().trim().min(2).max(120),
  guestEmail: z.string().trim().email().max(160),
  guestMessage: z.string().trim().max(600).optional(),
}).strict();

const createTransparentCard = z.object({
  ...ownership,
  giftId: z.string().uuid().nullable().optional(),
  customAmount: z.number().finite().min(1).max(100000).optional(),
  kind: z.enum(["gift", "contribution"]),
  guestName: z.string().trim().min(2).max(120),
  guestEmail: z.string().trim().email().max(160),
  guestMessage: z.string().trim().max(600).optional(),
  cardToken: z.string().min(8).max(256),
  paymentMethodId: z.string().regex(/^[a-z0-9_]{1,40}$/),
  installments: z.number().int().min(1).max(12),
}).strict();

const recoverTransparentPayment = z.object({ ...ownership }).strict();

const getTransparentCheckoutConfig = z.object({}).strict();

export const paymentSchemas = { createMercadoPagoOrder, verifyMercadoPagoOrder, createTransparentPix, createTransparentCard, recoverTransparentPayment, getTransparentCheckoutConfig };
