import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';

function authResponse(user) {
  return { token: signToken(user.id), user: user.toJSON() };
}

export async function register(req, res) {
  const { name, email, password } = req.valid.body;

  if (await User.exists({ email })) {
    throw AppError.conflict('An account with that email already exists');
  }

  // A parallel request could still win the race; the unique index turns that into a 409 too.
  const user = await User.create({ name, email, password });
  res.status(201).json(authResponse(user));
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message either way so the endpoint does not reveal which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw AppError.unauthorized('Invalid email or password');
  }

  res.json(authResponse(user));
}

export function me(req, res) {
  res.json({ user: req.user.toJSON() });
}
