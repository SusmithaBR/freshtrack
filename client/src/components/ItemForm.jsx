import { useState } from 'react';
import { ApiError } from '../api/client.js';
import { CATEGORIES, LOCATIONS } from '../utils/constants.js';
import { addDaysTo, todayLocal } from '../utils/dates.js';
import { validateItem } from '../utils/validateItem.js';
import { Field } from './Field.jsx';

const emptyItem = () => ({
  name: '',
  category: 'produce',
  location: 'fridge',
  quantity: '1',
  unit: 'pcs',
  expiresOn: addDaysTo(todayLocal(), 7),
  notes: '',
});

const QUICK_DATES = [
  { label: 'Tomorrow', days: 1 },
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '1 month', days: 30 },
];

export function ItemForm({ initial, onSubmit, onCancel, submitLabel = 'Add item' }) {
  const [values, setValues] = useState(() =>
    initial ? { ...emptyItem(), ...initial, quantity: String(initial.quantity) } : emptyItem(),
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field) => (event) => {
    setValues((v) => ({ ...v, [field]: event.target.value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateItem(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSubmit({
        name: values.name.trim(),
        category: values.category,
        location: values.location,
        quantity: Number(values.quantity),
        unit: values.unit.trim() || 'pcs',
        expiresOn: values.expiresOn,
        notes: values.notes.trim(),
      });
      if (!initial) setValues((v) => ({ ...emptyItem(), category: v.category, location: v.location }));
    } catch (err) {
      // Field problems show next to the field; anything else goes in the banner.
      if (err instanceof ApiError && err.details.length) setErrors(err.fieldErrors());
      else setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="item-form" onSubmit={handleSubmit} noValidate>
      <Field label="What is it?" error={errors.name}>
        {(props) => (
          <input
            {...props}
            className="input"
            value={values.name}
            onChange={set('name')}
            placeholder="e.g. Greek yogurt"
            maxLength={80}
            data-autofocus={initial ? '' : undefined}
            autoComplete="off"
          />
        )}
      </Field>

      <div className="item-form__row">
        <Field label="Quantity" error={errors.quantity}>
          {(props) => (
            <input
              {...props}
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={values.quantity}
              onChange={set('quantity')}
            />
          )}
        </Field>
        <Field label="Unit" error={errors.unit}>
          {(props) => (
            <input {...props} className="input" value={values.unit} onChange={set('unit')} maxLength={20} />
          )}
        </Field>
      </div>

      <div className="item-form__row">
        <Field label="Category">
          {(props) => (
            <select {...props} className="input" value={values.category} onChange={set('category')}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Kept in">
          {(props) => (
            <select {...props} className="input" value={values.location} onChange={set('location')}>
              {LOCATIONS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <Field label="Expires on" error={errors.expiresOn}>
        {(props) => (
          <>
            <input {...props} className="input" type="date" value={values.expiresOn} onChange={set('expiresOn')} />
            <div className="chips" aria-label="Quick dates">
              {QUICK_DATES.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  className="chip"
                  onClick={() => {
                    setValues((v) => ({ ...v, expiresOn: addDaysTo(todayLocal(), q.days) }));
                    setErrors((e) => ({ ...e, expiresOn: undefined }));
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </>
        )}
      </Field>

      <Field label="Notes" error={errors.notes} hint="Optional, e.g. opened on Monday">
        {(props) => (
          <textarea {...props} className="input" rows={2} value={values.notes} onChange={set('notes')} maxLength={300} />
        )}
      </Field>

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <div className="item-form__actions">
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
