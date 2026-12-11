import { apiRequest } from './client.js';

export const itemsApi = {
  list: (query) => apiRequest('/items', { query }),
  stats: (query) => apiRequest('/items/stats', { query }),
  create: (body) => apiRequest('/items', { method: 'POST', body }),
  update: (id, body) => apiRequest(`/items/${id}`, { method: 'PATCH', body }),
  remove: (id) => apiRequest(`/items/${id}`, { method: 'DELETE' }),
};
