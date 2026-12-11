import { Item } from '../src/models/Item.js';
import { User } from '../src/models/User.js';
import { addDays, todayUTC } from '../src/utils/dates.js';

const DEMO = { name: 'Demo User', email: 'demo@freshtrack.test', password: 'demo12345' };

// Offsets are days from today, so the demo always has a mix of fresh, soon and expired items.
const ITEMS = [
  { name: 'Greek yogurt', category: 'dairy', location: 'fridge', quantity: 2, unit: 'tubs', offset: 1 },
  { name: 'Spinach', category: 'produce', location: 'fridge', quantity: 1, unit: 'bag', offset: 0 },
  { name: 'Chicken thighs', category: 'meat', location: 'fridge', quantity: 500, unit: 'g', offset: 2 },
  { name: 'Sourdough loaf', category: 'bakery', location: 'pantry', quantity: 1, unit: 'loaf', offset: -1 },
  { name: 'Milk', category: 'dairy', location: 'fridge', quantity: 1, unit: 'L', offset: 5 },
  { name: 'Frozen peas', category: 'frozen', location: 'freezer', quantity: 1, unit: 'bag', offset: 120 },
  { name: 'Basmati rice', category: 'pantry', location: 'pantry', quantity: 2, unit: 'kg', offset: 300 },
  { name: 'Orange juice', category: 'drinks', location: 'fridge', quantity: 1, unit: 'carton', offset: 9 },
  { name: 'Paracetamol', category: 'medicine', location: 'cabinet', quantity: 16, unit: 'tablets', offset: 400 },
  { name: 'Cheddar', category: 'dairy', location: 'fridge', quantity: 200, unit: 'g', offset: -6, status: 'used' },
  { name: 'Bananas', category: 'produce', location: 'pantry', quantity: 4, unit: 'pcs', offset: -3, status: 'discarded' },
  { name: 'Eggs', category: 'dairy', location: 'fridge', quantity: 12, unit: 'pcs', offset: -2, status: 'used' },
];

export async function seedDemoData() {
  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Item.deleteMany({ owner: existing._id });
    await existing.deleteOne();
  }
  const user = await User.create(DEMO);
  const today = todayUTC();

  await Item.insertMany(
    ITEMS.map(({ offset, status = 'active', ...item }) => ({
      ...item,
      owner: user._id,
      expiresOn: addDays(today, offset),
      status,
      closedAt: status === 'active' ? null : addDays(today, offset),
    })),
  );

  return { email: DEMO.email, password: DEMO.password };
}
