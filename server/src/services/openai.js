import OpenAI from 'openai';
import {
  PROFILE_SYSTEM_PROMPT,
  PROFILE_USER_PROMPT,
  ASSESS_SYSTEM_PROMPT,
  ASSESS_USER_PROMPT,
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
 * Build a structured partner profile from raw extracted text.
 * Returns the parsed JSON profile object + token usage.
 */
export async function buildProfile(orgName, rawText) {
  const client = getClient();

  // Limit to ~60k chars to stay within context
  const safeText = truncateText(rawText, 60000);

  const response = await client.chat.completions.create({
    model: MODEL(),
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: PROFILE_SYSTEM_PROMPT },
      { role: 'user', content: PROFILE_USER_PROMPT(orgName, safeText) },
    ],
  });

  const content = response.choices[0].message.content;
  const profile = JSON.parse(content);

  return {
    profile,
    tokensUsed: response.usage?.total_tokens ?? 0,
    model: MODEL(),
  };
}

/**
 * Assess the fit between a stored partner profile and funder text.
 * Returns the full structured assessment JSON + token usage.
 */
export async function assessFit(partnerProfile, criteriaWeights, funderRawText) {
  const client = getClient();

  // Keep funder text concise — large docs rarely add more signal beyond 40k chars
  const safeFunderText = truncateText(funderRawText, 40000);

  const response = await client.chat.completions.create({
    model: MODEL(),
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: ASSESS_SYSTEM_PROMPT },
      {
        role: 'user',
        content: ASSESS_USER_PROMPT(partnerProfile, criteriaWeights, safeFunderText),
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

    // Recalculate weightedScore per criterion
    assessment.criteria = assessment.criteria.map((c) => ({
      ...c,
      weightedScore: parseFloat(((c.score || 0) * (c.weight || 0) / 100).toFixed(1)),
    }));
  }

  // Enforce verdict bands
  if (assessment.overallScore >= 70) {
    assessment.verdict = 'Aligned';
  } else if (assessment.overallScore >= 40) {
    assessment.verdict = 'Partially Aligned';
  } else {
    assessment.verdict = 'Not Aligned';
  }

  // Check if any eligibility criterion scored critically low (<=20) — override to Not Aligned
  const eligibilityCriterion = assessment.criteria?.find((c) => c.key === 'eligibility');
  if (eligibilityCriterion && eligibilityCriterion.score <= 20) {
    assessment.verdict = 'Not Aligned';
  }

  return {
    assessment,
    tokensUsed: response.usage?.total_tokens ?? 0,
    model: MODEL(),
  };
}
