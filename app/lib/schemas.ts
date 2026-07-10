import { z } from "zod";

export const roleSchema = z.enum(["house_hunter", "owner", "admin"]);
export const categorySchema = z.enum(["new_home", "second_hand", "rental", "commercial"]);
export const transactionModeSchema = z.enum(["sale", "lease"]);

export const requestCodeSchema = z.object({ email: z.string().email().transform((email) => email.trim().toLowerCase()), turnstileToken: z.string().optional() });
export const verifyCodeSchema = z.object({ email: z.string().email().transform((email) => email.trim().toLowerCase()), code: z.string().regex(/^\d{6}$/), turnstileToken: z.string().optional() });
export const bookingSchema = z.object({ listingId: z.string().min(1), requestedDate: z.string().min(1), note: z.string().max(1000).optional() });
export const messageSchema = z.object({ listingId: z.string().min(1), message: z.string().min(1).max(2000) });
export const listingDraftSchema = z.object({ title: z.string().min(3).max(120), category: categorySchema, transactionMode: transactionModeSchema, location: z.string().min(2), price: z.number().positive(), description: z.string().max(3000).optional() });

export type Role = z.infer<typeof roleSchema>;
export type ListingDraft = z.infer<typeof listingDraftSchema>;
