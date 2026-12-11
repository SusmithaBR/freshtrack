import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.js';
import { validateItem } from '../utils/validateItem.js';
import { ItemForm } from './ItemForm.jsx';

const valid = { name: 'Milk', quantity: '1', expiresOn: '2027-01-01', notes: '' };

describe('validateItem', () => {
  it('accepts a valid item', () => {
    expect(validateItem(valid)).toEqual({});
  });

  it('flags missing name, bad quantity and missing date', () => {
    expect(validateItem({ ...valid, name: '   ', quantity: '0', expiresOn: '' })).toEqual({
      name: expect.any(String),
      quantity: expect.any(String),
      expiresOn: expect.any(String),
    });
    expect(validateItem({ ...valid, quantity: '' }).quantity).toBeDefined();
  });
});

describe('<ItemForm />', () => {
  it('does not call onSubmit when the form is invalid and shows the error', async () => {
    const onSubmit = vi.fn();
    render(<ItemForm onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Give the item a name')).toBeInTheDocument();
    expect(screen.getByLabelText('What is it?')).toHaveAttribute('aria-invalid', 'true');
  });

  it('submits cleaned values and resets the name afterwards', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ItemForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('What is it?'), '  Greek yogurt ');
    await userEvent.clear(screen.getByLabelText('Quantity'));
    await userEvent.type(screen.getByLabelText('Quantity'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: 'Greek yogurt', quantity: 2 }));
    expect(screen.getByLabelText('What is it?')).toHaveValue('');
  });

  it('shows server-side field errors next to the field', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(400, 'Bad', [{ field: 'name', message: 'Name is taken by the server' }]));
    render(<ItemForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('What is it?'), 'Milk');
    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));

    expect(await screen.findByText('Name is taken by the server')).toBeInTheDocument();
  });

  it('shows a banner for non-field errors such as a network failure', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(0, "Can't reach the server."));
    render(<ItemForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('What is it?'), 'Milk');
    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server.");
  });
});
