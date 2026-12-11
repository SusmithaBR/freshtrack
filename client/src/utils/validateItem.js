/** Checks the same rules as the API so most mistakes are caught before a round trip. */
export function validateItem(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Give the item a name';
  else if (values.name.trim().length > 80) errors.name = 'Keep the name under 80 characters';

  const qty = Number(values.quantity);
  if (values.quantity === '' || Number.isNaN(qty)) errors.quantity = 'Enter a number';
  else if (qty <= 0) errors.quantity = 'Must be more than 0';

  if (!values.expiresOn) errors.expiresOn = 'Pick the expiry date';
  if (values.notes.length > 300) errors.notes = 'Notes can be up to 300 characters';
  return errors;
}
