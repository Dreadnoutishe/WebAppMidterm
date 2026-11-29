export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new ApiError(error.name === 'TimeoutError'
      ? 'The API took too long to respond. Try again.'
      : 'Could not reach Mission Control. Check the connection and try again.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = data?.detail;
    const issues = Array.isArray(detail) && detail.map(({ loc, msg }) => {
      const field = loc.at(-1);
      return field === 'body' ? msg : `${String(field).replaceAll('_', ' ')} · ${msg}`;
    }).join(' ');
    throw new ApiError(issues || (typeof detail === 'string' && detail)
      || `The API returned HTTP ${response.status}.`, response.status);
  }
  if (!data) throw new ApiError('The API returned an unreadable response.', response.status);
  return data;
}
