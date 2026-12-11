import { getToken } from './auth';

const API_BASE = 'https://assignment-plagiarism-zcmo.onrender.com';

async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const err = new Error(data?.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export function getFileData() {
  return apiRequest('/filedata', { method: 'GET' });
}

export function saveFileData(filedetails) {
  return apiRequest('/filedata', {
    method: 'PUT',
    body: JSON.stringify({ filedetails }),
  });
}

export function getFileResults() {
  return apiRequest('/fileresult', { method: 'GET' });
}

export function saveFileResult(fileresult) {
  return apiRequest('/fileresult', {
    method: 'PUT',
    body: JSON.stringify({ fileresult }),
  });
}

export function queryDatabaseIndex(grams) {
  return apiRequest('/database', {
    method: 'POST',
    body: JSON.stringify({ data: grams }),
  });
}

