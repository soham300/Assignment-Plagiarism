const API_BASE = 'https://assignment-plagiarism-zcmo.onrender.com';


export function getToken() {
  return localStorage.getItem('token');
}

export function setToken(token) {
  localStorage.setItem('token', token);
}

export function clearToken() {
  localStorage.removeItem('token');
}

export async function loginUser({ email, password }) {
  const response = await fetch(`${API_BASE}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Invalid email or password.');
  }

  setToken(result.token);
  return result;
}

export async function signupUser({ username, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const response = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: username.trim(),
      email: normalizedEmail,
      password: password.trim(),
    }),
  });

  const result = await response.json();

  if (response.status === 409) {
    const err = new Error(result.message || 'An account with this email already exists.');
    err.status = 409;
    throw err;
  }

  if (!response.ok) {
    throw new Error(result.message || 'Unable to create account. Please try again.');
  }

  await fetch(`${API_BASE}/filedata`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: normalizedEmail, filedetails: [] }),
  });

  await fetch(`${API_BASE}/fileresult`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: normalizedEmail, filesprocesed: [] }),
  });

  clearToken();
  return result;
}

export async function fetchUserProfile() {
  const token = getToken();
  if (!token) return null;

  const response = await fetch(`${API_BASE}/profile`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) {
    clearToken();
    const err = new Error('Your session has expired. Please log in again.');
    err.status = 401;
    throw err;
  }

  if (!response.ok) {
    throw new Error(`Profile request failed: ${response.status}`);
  }

  const result = await response.json();
  return result[0] || null;
}

