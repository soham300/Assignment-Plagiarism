const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export function getStoredToken() {
  return localStorage.getItem("token");
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem("token", token);
  } else {
    localStorage.removeItem("token");
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const err = new Error(data?.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  async login(email, password) {
    return request("/users/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async signup({ username, email, password }) {
    const userRes = await request("/users", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    });

    // Initialize empty filedata & fileresult records for the new user (ignore 409 if already initialized)
    await Promise.allSettled([
      request("/filedata", {
        method: "POST",
        body: JSON.stringify({ email, filedetails: [] }),
      }),
      request("/fileresult", {
        method: "POST",
        body: JSON.stringify({ email, filesprocesed: [] }),
      }),
    ]);

    return userRes;
  },

  async getProfile() {
    const data = await request("/profile", { method: "GET" });
    return Array.isArray(data) ? data[0] || null : data;
  },

  async getFileData() {
    const data = await request("/filedata", { method: "GET" });
    return Array.isArray(data) ? data[0] || null : data;
  },

  async saveFileData(filedetails) {
    return request("/filedata", {
      method: "PUT",
      body: JSON.stringify({ filedetails }),
    });
  },

  async getFileResults() {
    return request("/fileresult", { method: "GET" });
  },

  async saveFileResult(fileresult) {
    return request("/fileresult", {
      method: "PUT",
      body: JSON.stringify({ fileresult }),
    });
  },

  async saveStudentReview(payload) {
    return request("/fileresult/review", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async renameHistorySession(payload) {
    return request("/fileresult/session", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async deleteHistorySession(payload) {
    return request("/fileresult/session", {
      method: "DELETE",
      body: JSON.stringify(payload),
    });
  },

  async getReferences() {
    const data = await request("/references", { method: "GET" });
    return Array.isArray(data?.references) ? data.references : [];
  },

  async saveReference(reference) {
    const data = await request("/references", {
      method: "POST",
      body: JSON.stringify(reference),
    });
    return Array.isArray(data?.references) ? data.references : [];
  },

  async deleteReference(refId) {
    const data = await request(`/references/${encodeURIComponent(refId)}`, {
      method: "DELETE",
    });
    return Array.isArray(data?.references) ? data.references : [];
  },
};
