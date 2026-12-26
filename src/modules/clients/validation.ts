import { z } from 'zod';
import { normalizeDigits } from '@/lib/utils';

export const clientSchema = z.object({
  full_name: z.string().trim().min(2, 'Ingresá nombre y apellido (mínimo 2 caracteres).').max(160),
  doc_type: z.enum(['DNI', 'CUIT', 'PASAPORTE']).nullable().optional(),
  doc_number: z
    .string()
    .trim()
    .max(30)
    .optional()
    .transform((v) => (v ? normalizeDigits(v) : null)),
  phone: z.string().trim().max(40).optional().nullable(),
  whatsapp: z.string().trim().max(40).optional().nullable(),
  email: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || z.string().email().safeParse(v).success, 'Correo electrónico inválido.'),
  notes: z.string().trim().max(2000).optional().nullable()
});

export type ClientInput = z.infer<typeof clientSchema>;
