import { apiRequest } from './client.js';

export const authApi = {
  register: (body) => apiRequest('/auth/register', { method: 'POST', body }),
  login: (body) => apiRequest('/auth/login', { method: 'POST', body }),
  me: () => apiRequest('/auth/me'),
};
