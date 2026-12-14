import api, { unwrap } from './client';

function withParams(params = {}) {
  const clean = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    clean[key] = value;
  });
  return clean;
}

export async function listProviders(params = {}) {
  const { data, meta } = unwrap(await api.get('/providers', { params: withParams(params) }));
  return { data: data || [], meta };
}

export async function getProvider(id) {
  const { data } = unwrap(await api.get(`/providers/${id}`));
  return data;
}

export async function createProvider(payload) {
  const { data, message } = unwrap(await api.post('/providers', payload));
  return { data, message };
}

export async function updateProvider(id, payload) {
  const { data, message } = unwrap(await api.patch(`/providers/${id}`, payload));
  return { data, message };
}

export async function archiveProvider(id) {
  const { data, message } = unwrap(await api.patch(`/providers/${id}/archive`, {}));
  return { data, message };
}

export async function restoreProvider(id) {
  const { data, message } = unwrap(await api.patch(`/providers/${id}/restore`, {}));
  return { data, message };
}

export async function deleteProvider(id) {
  await api.delete(`/providers/${id}`);
}
