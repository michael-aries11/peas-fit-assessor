const BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

// ─── Partners ────────────────────────────────────────────────────────────────

export const getPartners = () => request('/partners');
export const getPartner = (id) => request(`/partners/${id}`);
export const createPartner = (body) =>
  request('/partners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const updatePartner = (id, body) =>
  request(`/partners/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const deletePartner = (id) => request(`/partners/${id}`, { method: 'DELETE' });
export const clearPartnerDocs = (id) =>
  request(`/partners/${id}/docs`, { method: 'DELETE' });

export const uploadPartnerDocs = (id, files) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('files', f));
  return request(`/partners/${id}/docs`, { method: 'POST', body: fd });
};

// ─── Assessments ─────────────────────────────────────────────────────────────

export const getAssessments = (partnerId) =>
  request(`/assess${partnerId ? `?partnerId=${partnerId}` : ''}`);
export const getAssessment = (id) => request(`/assess/${id}`);
export const deleteAssessment = (id) => request(`/assess/${id}`, { method: 'DELETE' });

export const runAssessment = ({ partnerId, funderFiles, pastedText, funderName }) => {
  const fd = new FormData();
  if (partnerId) fd.append('partnerId', partnerId);
  if (funderName) fd.append('funderName', funderName);
  if (pastedText) fd.append('pastedText', pastedText);
  if (funderFiles) funderFiles.forEach((f) => fd.append('funderFiles', f));
  return request('/assess', { method: 'POST', body: fd });
};
