let inMemoryAccessToken = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

async function tryRefreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then(async (res) => {
        if (!res.ok) {
          setAccessToken(null);
          return null;
        }
        const json = await res.json();
        const nextToken = json?.data?.accessToken || null;
        setAccessToken(nextToken);
        return nextToken;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuthRetry = false, responseType } = options;
  const reqHeaders = { ...headers };

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (!isFormData && body !== undefined && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (inMemoryAccessToken && !reqHeaders.Authorization) {
    reqHeaders.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const response = await fetch(path, {
    method,
    credentials: 'include',
    headers: reqHeaders,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (response.status === 401 && !skipAuthRetry && !path.includes('/auth/login') && !path.includes('/auth/refresh')) {
    const renewed = await tryRefreshAccessToken();
    if (renewed) {
      return apiRequest(path, { ...options, skipAuthRetry: true });
    }
  }

  if (response.ok && responseType === 'blob') {
    return response.blob();
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.error?.message || `Request failed with status ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.code = payload?.error?.code;
    throw err;
  }

  return payload?.data ?? payload;
}

export async function uploadFileToApi(file, { kind = 'any', folder = 'campusconnect/uploads' } = {}) {
  const formData = new FormData();
  formData.append('kind', kind);
  formData.append('folder', folder);
  formData.append('file', file);
  const data = await apiRequest('/api/v1/uploads', {
    method: 'POST',
    body: formData,
  });
  return data.file;
}
