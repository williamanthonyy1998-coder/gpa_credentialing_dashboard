import api, { persistSessionUser, unwrap, getApiErrorMessage } from './client';

export async function login(email, password) {
  const response = await api.post('/auth/login', { email, password });
  const { data } = unwrap(response);
  persistSessionUser(data.user);
  return data;
}

export async function fetchMe() {
  const { data } = unwrap(await api.get('/auth/me'));
  return data;
}

export async function updateProfile(payload) {
  const { data, message } = unwrap(await api.patch('/auth/profile', payload));
  persistSessionUser({
    id: data.id,
    email: data.email,
    name: data.name,
    role: data.role
  });
  return { data, message };
}

export async function requestPasswordReset(email) {
  const { message } = unwrap(await api.post('/auth/password-reset/request', { email }));
  return message;
}

export async function confirmPasswordReset(token, password) {
  const { message } = unwrap(await api.post('/auth/password-reset/confirm', { token, password }));
  return message;
}

export async function changePassword(currentPassword, newPassword) {
  const { data, message } = unwrap(
    await api.post('/auth/password/change', { currentPassword, newPassword })
  );
  if (data?.csrfToken) {
    try {
      sessionStorage.setItem('credentialing_csrf', data.csrfToken);
    } catch {
      /* ignore */
    }
  }
  return { data, message };
}

export { getApiErrorMessage };
