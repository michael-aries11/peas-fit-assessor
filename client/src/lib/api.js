const BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

// ─── Partners (grantee) ───────────────────────────────────────────────────────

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

// ─── Funders (grantor) ────────────────────────────────────────────────────────

export const getFunders = () => request('/funders');
export const getFunder = (id) => request(`/funders/${id}`);
export const createFunder = (body) =>
  request('/funders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const updateFunder = (id, body) =>
  request(`/funders/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const deleteFunder = (id) => request(`/funders/${id}`, { method: 'DELETE' });
export const clearFunderDocs = (id) => request(`/funders/${id}/docs`, { method: 'DELETE' });

export const buildFunderProfile = (id, { files = [], pastedText = '', sourceUrl = '' }) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('files', f));
  if (pastedText) fd.append('pastedText', pastedText);
  if (sourceUrl) fd.append('sourceUrl', sourceUrl);
  return request(`/funders/${id}/docs`, { method: 'POST', body: fd });
};

// ─── Scraper ─────────────────────────────────────────────────────────────────

export const scrapeUrl = (url) =>
  request('/scrape', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

// ─── Criteria library ─────────────────────────────────────────────────────────

export const getCriteria = () => request('/criteria');
export const createCriterion = (body) =>
  request('/criteria', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const updateCriterion = (id, body) =>
  request(`/criteria/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const deleteCriterion = (id) => request(`/criteria/${id}`, { method: 'DELETE' });

// ─── Assessments ─────────────────────────────────────────────────────────────

export const getAssessments = (partnerId) =>
  request(`/assess${partnerId ? `?partnerId=${partnerId}` : ''}`);
export const getAssessment = (id) => request(`/assess/${id}`);
export const deleteAssessment = (id) => request(`/assess/${id}`, { method: 'DELETE' });

export const getProposalSources = (id) => request(`/assess/${id}/proposal-sources`);
export const generateProposal = (id, sources = {}) =>
  request(`/assess/${id}/proposal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sources),
  });
export const updateProposal = (id, fields) =>
  request(`/assess/${id}/proposal`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });

export const runAssessment = ({ partnerId, funderProfileId, funderFiles, pastedText, funderName, criteriaOverride }) => {
  const fd = new FormData();
  if (partnerId) fd.append('partnerId', partnerId);
  if (funderProfileId) fd.append('funderProfileId', funderProfileId);
  if (funderName) fd.append('funderName', funderName);
  if (pastedText) fd.append('pastedText', pastedText);
  if (funderFiles) funderFiles.forEach((f) => fd.append('funderFiles', f));
  if (criteriaOverride) fd.append('criteriaOverride', JSON.stringify(criteriaOverride));
  return request('/assess', { method: 'POST', body: fd });
};
