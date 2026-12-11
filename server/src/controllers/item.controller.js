import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { AppError } from '../utils/AppError.js';
import { addDays, parseDateOnly, todayUTC } from '../utils/dates.js';

const SORTS = {
  expiresOn: { expiresOn: 1, name: 1 },
  '-expiresOn': { expiresOn: -1, name: 1 },
  name: { name: 1 },
  '-createdAt': { createdAt: -1 },
  '-closedAt': { closedAt: -1, _id: -1 },
};

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveToday(today) {
  return today ? parseDateOnly(today) : todayUTC();
}

/** Loads an item only if it belongs to the current user. Other users' items look like they don't exist. */
async function findOwnedItem(req) {
  const item = await Item.findOne({ _id: req.valid.params.id, owner: req.user._id });
  if (!item) throw AppError.notFound('Item not found');
  return item;
}

export async function listItems(req, res) {
  const { status, category, q, view, days, today, sort, page, limit } = req.valid.query;
  const filter = { owner: req.user._id };

  if (status === 'closed') filter.status = { $in: ['used', 'discarded'] };
  else if (status !== 'all') filter.status = status;
  if (category) filter.category = category;
  if (q) filter.name = { $regex: escapeRegex(q), $options: 'i' };

  if (view) {
    const start = resolveToday(today);
    filter.status = 'active';
    filter.expiresOn = view === 'expired' ? { $lt: start } : { $gte: start, $lte: addDays(start, days) };
  }

  const [items, total] = await Promise.all([
    Item.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}

export async function getItem(req, res) {
  res.json({ item: await findOwnedItem(req) });
}

export async function createItem(req, res) {
  const { expiresOn, ...rest } = req.valid.body;
  const item = await Item.create({ ...rest, expiresOn: parseDateOnly(expiresOn), owner: req.user._id });
  res.status(201).json({ item });
}

export async function updateItem(req, res) {
  const item = await findOwnedItem(req);
  const { expiresOn, status, ...rest } = req.valid.body;

  item.set(rest);
  if (expiresOn) item.expiresOn = parseDateOnly(expiresOn);

  if (status && status !== item.status) {
    item.status = status;
    item.closedAt = status === 'active' ? null : new Date();
  }

  await item.save();
  res.json({ item });
}

export async function deleteItem(req, res) {
  const item = await findOwnedItem(req);
  await item.deleteOne();
  res.status(204).end();
}

export async function getStats(req, res) {
  const { days, today } = req.valid.query;
  const start = resolveToday(today);
  const soonEnd = addDays(start, days);
  const owner = new mongoose.Types.ObjectId(req.user.id);

  // One round trip: $facet runs the separate counts over the same set of documents.
  const [result] = await Item.aggregate([
    { $match: { owner } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        expired: [{ $match: { status: 'active', expiresOn: { $lt: start } } }, { $count: 'count' }],
        expiringSoon: [
          { $match: { status: 'active', expiresOn: { $gte: start, $lte: soonEnd } } },
          { $count: 'count' },
        ],
        byCategory: [
          { $match: { status: 'active' } },
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ],
      },
    },
  ]);

  const statusCounts = Object.fromEntries(result.byStatus.map((row) => [row._id, row.count]));
  const active = statusCounts.active ?? 0;
  const used = statusCounts.used ?? 0;
  const discarded = statusCounts.discarded ?? 0;
  const closed = used + discarded;

  res.json({
    stats: {
      active,
      used,
      discarded,
      expired: result.expired[0]?.count ?? 0,
      expiringSoon: result.expiringSoon[0]?.count ?? 0,
      days,
      // Share of finished items that were thrown away rather than used. Null until something is closed.
      wasteRate: closed === 0 ? null : Math.round((discarded / closed) * 100),
      byCategory: result.byCategory.map((row) => ({ category: row._id, count: row.count })),
    },
  });
}
