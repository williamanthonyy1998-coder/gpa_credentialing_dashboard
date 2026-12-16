import api, { unwrap } from './client';

function withParams(params = {}) {
  const clean = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    clean[key] = value;
  });
  return clean;
}

export async function listPractices(params = {}) {
  const { data, meta } = unwrap(await api.get('/practices', { params: withParams(params) }));
  return { data: data || [], meta };
}

export async function getPractice(id) {
  const { data } = unwrap(await api.get(`/practices/${id}`));
  return data;
}

export async function createPractice(payload) {
  const { data, message } = unwrap(await api.post('/practices', payload));
  return { data, message };
}

export async function updatePractice(id, payload) {
  const { data, message } = unwrap(await api.patch(`/practices/${id}`, payload));
  return { data, message };
}

export async function archivePractice(id) {
  const { data, message } = unwrap(await api.patch(`/practices/${id}/archive`, {}));
  return { data, message };
}

export async function restorePractice(id) {
  const { data, message } = unwrap(await api.patch(`/practices/${id}/restore`, {}));
  return { data, message };
}

export async function deletePractice(id) {
  await api.delete(`/practices/${id}`);
}
