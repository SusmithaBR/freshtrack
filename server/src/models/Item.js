import mongoose from 'mongoose';

export const CATEGORIES = ['produce', 'dairy', 'meat', 'bakery', 'pantry', 'frozen', 'drinks', 'medicine', 'other'];
export const LOCATIONS = ['fridge', 'freezer', 'pantry', 'cabinet', 'other'];
export const STATUSES = ['active', 'used', 'discarded'];

const itemSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    location: { type: String, enum: LOCATIONS, default: 'fridge' },
    quantity: { type: Number, required: true, min: 0.01, default: 1 },
    unit: { type: String, trim: true, maxlength: 20, default: 'pcs' },
    // Stored as UTC midnight of the calendar date the item expires on.
    expiresOn: { type: Date, required: true },
    status: { type: String, enum: STATUSES, default: 'active' },
    // Set when the item leaves the active list, so history can be ordered by it.
    closedAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true },
);

// Most reads are "this user's active items, soonest expiry first".
itemSchema.index({ owner: 1, status: 1, expiresOn: 1 });

itemSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    ret.expiresOn = ret.expiresOn.toISOString().slice(0, 10);
    delete ret._id;
    delete ret.__v;
    delete ret.owner;
    return ret;
  },
});

export const Item = mongoose.model('Item', itemSchema);
