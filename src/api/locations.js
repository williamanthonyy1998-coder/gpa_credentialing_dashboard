import api, { unwrap } from './client';

function withParams(params = {}) {
  const clean = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    clean[key] = value;
  });
  return clean;
}

export async function listLocations(params = {}) {
  const { data, meta } = unwrap(await api.get('/locations', { params: withParams(params) }));
  return { data: data || [], meta };
}

export async function getLocation(id) {
  const { data } = unwrap(await api.get(`/locations/${id}`));
  return data;
}

export async function createLocation(payload) {
  const { data, message } = unwrap(await api.post('/locations', payload));
  return { data, message };
}

export async function updateLocation(id, payload) {
  const { data, message } = unwrap(await api.patch(`/locations/${id}`, payload));
  return { data, message };
}

export async function archiveLocation(id) {
  const { data, message } = unwrap(await api.patch(`/locations/${id}/archive`, {}));
  return { data, message };
}

export async function restoreLocation(id) {
  const { data, message } = unwrap(await api.patch(`/locations/${id}/restore`, {}));
  return { data, message };
}

export async function deleteLocation(id) {
  await api.delete(`/locations/${id}`);
}
