import OpenAI from 'openai';
import {
  PROFILE_SYSTEM_PROMPT,
  PROFILE_USER_PROMPT,
  FUNDER_PROFILE_SYSTEM_PROMPT,
  FUNDER_PROFILE_USER_PROMPT,
  ASSESS_SYSTEM_PROMPT,
  ASSESS_USER_PROMPT,
  PROPOSAL_SYSTEM_PROMPT,
  PROPOSAL_USER_PROMPT,
} from './prompts.js';
import { truncateText } from './extractText.js';

let _client = null;

function getClient() {
  if (!_client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OPENAI_API_KEY is not set');
    _client = new OpenAI({ apiKey });
  }
  return _client;
}

const MODEL = () => process.env.OPENAI_MODEL || 'gpt-4o-mini';

/**
 * Build a Markdown profile for a grantee (partner) from raw extracted text.
 * Returns { markdown, tokensUsed, model }.
 */
export async function buildProfile(orgName, rawText) {
  const client = getClient();
  const safeText = truncateText(rawText, 60000);

  const response = await client.chat.completions.create({
    model: MODEL(),
    temperature: 0,
    messages: [
      { role: 'system', content: PROFILE_SYSTEM_PROMPT },
      { role: 'user', content: PROFILE_USER_PROMPT(orgName, safeText) },
    ],
  });

  const markdown = response.choices[0].message.content.trim();

  return {
    markdown,
    tokensUsed: response.usage?.total_tokens ?? 0,
    model: MODEL(),
  };
}

/**
 * Build a Markdown profile for a grantor (funder) from raw extracted text.
 * Returns { markdown, tokensUsed, model }.
 */
export async function buildFunderProfile(funderName, rawText) {
  const client = getClient();
  const safeText = truncateText(rawText, 60000);

  const response = await client.chat.completions.create({
    model: MODEL(),
    temperature: 0,
    messages: [
      { role: 'system', content: FUNDER_PROFILE_SYSTEM_PROMPT },
      { role: 'user', content: FUNDER_PROFILE_USER_PROMPT(funderName, safeText) },
    ],
  });

  const markdown = response.choices[0].message.content.trim();

  return {
    markdown,
    tokensUsed: response.usage?.total_tokens ?? 0,
    model: MODEL(),
  };
}

/**
 * Assess the fit between partner and funder.
 * partnerMarkdown: the editable Markdown profile (preferred).
 * Falls back to JSON.stringify(structuredProfile) for legacy partners.
 * Returns { assessment, tokensUsed, model }.
 */
export async function assessFit(partnerMarkdown, criteriaWeights, funderRawText) {
  const client = getClient();
  const safeFunderText = truncateText(funderRawText, 40000);

  const response = await client.chat.completions.create({
    model: MODEL(),
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: ASSESS_SYSTEM_PROMPT },
      {
        role: 'user',
        content: ASSESS_USER_PROMPT(partnerMarkdown, criteriaWeights, safeFunderText),
      },
    ],
  });

  const content = response.choices[0].message.content;
  const assessment = JSON.parse(content);

  // Recalculate overallScore server-side to guard against model drift
  if (assessment.criteria && Array.isArray(assessment.criteria)) {
    const totalWeight = assessment.criteria.reduce((s, c) => s + (c.weight || 0), 0);
    if (totalWeight > 0) {
      const weighted = assessment.criteria.reduce(
        (s, c) => s + (c.score || 0) * (c.weight || 0),
        0
      );
      assessment.overallScore = Math.round(weighted / totalWeight);
    }

    assessment.criteria = assessment.criteria.map((c) => ({
      ...c,
      weightedScore: parseFloat(((c.score || 0) * (c.weight || 0) / 100).toFixed(1)),
    }));
  }

  // Enforce verdict bands (server-side, aligned with prompt thresholds)
  if (assessment.overallScore >= 65) {
    assessment.verdict = 'Aligned';
  } else if (assessment.overallScore >= 35) {
    assessment.verdict = 'Partially Aligned';
  } else {
    assessment.verdict = 'Not Aligned';
  }

  // Hard eligibility override — only fires for an extremely clear, explicit exclusion
  // (score of 10 or below). Scores 11-20 remain visible in the scorecard as a concern
  // but no longer force a Not Aligned verdict.
  const eligibilityCriterion = assessment.criteria?.find((c) => c.key === 'eligibility');
  if (eligibilityCriterion && eligibilityCriterion.score <= 10) {
    assessment.verdict = 'Not Aligned';
  }

  return {
    assessment,
    tokensUsed: response.usage?.total_tokens ?? 0,
    model: MODEL(),
  };
}

/**
 * Draft a tailored grant proposal for a funder that has been assessed as aligned.
 * partnerMarkdown: the grantee profile (source of truth for org facts).
 * funderText:      the funder's guidelines / profile markdown.
 * assessment:      the completed fit assessment (verdict, criteria, keyFactors, etc.).
 * Returns { markdown, tokensUsed, model }.
 */
export async function draftProposal(partnerMarkdown, funderName, funderText, assessment) {
  const client = getClient();
  const safePartner = truncateText(partnerMarkdown || '', 40000);
  const safeFunderText = truncateText(funderText || '', 30000);

  const response = await client.chat.completions.create({
    model: MODEL(),
    temperature: 0.4,
    messages: [
      { role: 'system', content: PROPOSAL_SYSTEM_PROMPT },
      {
        role: 'user',
        content: PROPOSAL_USER_PROMPT(safePartner, funderName, safeFunderText, assessment),
      },
    ],
  });

  const markdown = response.choices[0].message.content.trim();

  return {
    markdown,
    tokensUsed: response.usage?.total_tokens ?? 0,
    model: MODEL(),
  };
}
