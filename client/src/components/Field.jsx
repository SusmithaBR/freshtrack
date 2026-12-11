import { useId } from 'react';

/** Label + control + error message, wired up with aria attributes. */
export function Field({ label, error, hint, children, className = '' }) {
  const id = useId();
  const errorId = `${id}-error`;
  const control = children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? errorId : undefined });

  return (
    <div className={`field ${error ? 'field--error' : ''} ${className}`}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {control}
      {error ? (
        <p id={errorId} className="field__error">
          {error}
        </p>
      ) : (
        hint && <p className="field__hint">{hint}</p>
      )}
    </div>
  );
}
