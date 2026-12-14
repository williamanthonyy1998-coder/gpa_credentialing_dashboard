import api, { unwrap } from './client';

export async function fetchDashboard() {
  const { data } = unwrap(await api.get('/dashboard'));
  return data;
}
