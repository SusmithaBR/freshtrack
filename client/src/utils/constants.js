export const CATEGORIES = [
  { value: 'produce', label: 'Produce' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'meat', label: 'Meat & fish' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'pantry', label: 'Pantry' },
  { value: 'frozen', label: 'Frozen' },
  { value: 'drinks', label: 'Drinks' },
  { value: 'medicine', label: 'Medicine' },
  { value: 'other', label: 'Other' },
];

export const LOCATIONS = [
  { value: 'fridge', label: 'Fridge' },
  { value: 'freezer', label: 'Freezer' },
  { value: 'pantry', label: 'Pantry' },
  { value: 'cabinet', label: 'Cabinet' },
  { value: 'other', label: 'Other' },
];

export const labelFor = (list, value) => list.find((o) => o.value === value)?.label ?? value;

// Items expiring within this many days count as "use soon".
export const SOON_DAYS = 3;
