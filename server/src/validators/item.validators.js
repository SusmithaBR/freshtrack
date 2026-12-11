import { z } from 'zod';
import { CATEGORIES, LOCATIONS, STATUSES } from '../models/Item.js';
import { parseDateOnly } from '../utils/dates.js';

const dateOnly = z
  .string()
  .refine((value) => parseDateOnly(value) !== null, 'Use a real date in YYYY-MM-DD format');

const itemFields = {
  name: z.string().trim().min(1, 'Name is required').max(80, 'Name must be 80 characters or fewer'),
  category: z.enum(CATEGORIES),
  location: z.enum(LOCATIONS),
  quantity: z.coerce
    .number({ error: 'Quantity must be a number' })
    .positive('Quantity must be more than 0')
    .max(100000, 'Quantity looks too large'),
  unit: z.string().trim().max(20, 'Unit must be 20 characters or fewer'),
  expiresOn: dateOnly,
  notes: z.string().trim().max(300, 'Notes must be 300 characters or fewer'),
};

export const createItemSchema = z.strictObject({
  name: itemFields.name,
  expiresOn: itemFields.expiresOn,
  category: itemFields.category.default('other'),
  location: itemFields.location.default('fridge'),
  quantity: itemFields.quantity.default(1),
  unit: itemFields.unit.default('pcs'),
  notes: itemFields.notes.default(''),
});

export const updateItemSchema = z
  .strictObject({
    ...Object.fromEntries(Object.entries(itemFields).map(([key, schema]) => [key, schema.optional()])),
    status: z.enum(STATUSES).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, 'Send at least one field to update');

export const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid item id'),
});

const positiveInt = (fallback, max) => z.coerce.number().int().min(1).max(max).default(fallback);

export const listItemsQuerySchema = z.object({
  // "closed" = used or discarded, for the history view.
  status: z.enum([...STATUSES, 'closed', 'all']).default('active'),
  category: z.enum(CATEGORIES).optional(),
  q: z.string().trim().max(80).optional(),
  // "expiring" = within `days` from today, "expired" = before today. Only applies to active items.
  view: z.enum(['expiring', 'expired']).optional(),
  days: positiveInt(3, 30),
  // The client sends its local date so "today" matches what the user sees on their calendar.
  today: dateOnly.optional(),
  sort: z.enum(['expiresOn', '-expiresOn', 'name', '-createdAt', '-closedAt']).default('expiresOn'),
  page: positiveInt(1, 10000),
  limit: positiveInt(50, 100),
});

export const statsQuerySchema = z.object({
  days: positiveInt(3, 30),
  today: dateOnly.optional(),
});
