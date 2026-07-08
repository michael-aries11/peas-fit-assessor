/**
 * Prompts and JSON schemas for the two OpenAI calls:
 *   1. buildProfilePrompt  — condense partner docs into a structured profile
 *   2. assessFitPrompt     — score funder fit against the stored partner profile
 */

// ─── Profile Builder ─────────────────────────────────────────────────────────

export const PROFILE_SYSTEM_PROMPT = `You are an expert in international development, non-profit fundraising, and grant analysis. 
Your task is to read one or more documents from a non-profit organisation and extract a precise, structured profile that will later be used to assess fit with potential funders.

Rules:
- Be specific and evidence-based. Extract real figures, named programmes, and cited geographies — no vague generalisations.
- Where documents conflict, treat the most recent Annual Report as authoritative.
- If a field cannot be determined from the documents, set it to null.
- Do NOT invent information. State only what is evidenced in the source material.
- Express funding needs as a realistic range based on programme costs and grant history visible in the documents.
- Output ONLY valid JSON matching the schema. No markdown, no prose outside the JSON.`;

export const PROFILE_USER_PROMPT = (orgName, rawText) => `
Organisation name: ${orgName}

Below are the source documents. Extract the structured profile.

SOURCE DOCUMENTS:
${rawText}

Return a JSON object with exactly this structure:
{
  "mission": "string — the organisation's stated mission in one or two sentences",
  "vision": "string — the organisation's stated vision or long-term goal",
  "sectors": ["array of thematic sectors, e.g. Education, Girls' Education, Health"],
  "geographies": ["array of countries or regions where the organisation works"],
  "beneficiaries": "string — who the organisation primarily serves",
  "fundingNeedsMin": number or null — minimum realistic single grant ask in GBP,
  "fundingNeedsMax": number or null — maximum realistic single grant ask in GBP,
  "fundingNeedsNarrative": "string — 1-2 sentences explaining the funding need and how grant money would typically be used",
  "currentFunders": ["array of current or recent funders named in the documents"],
  "keyImpactStats": ["array of up to 8 specific, quantified impact statements from the documents, e.g. '92,000 students enrolled across 5 countries in 2024'"],
  "strategicPriorities": ["array of up to 6 current strategic priorities or focus areas"],
  "organisationType": "string — e.g. Registered Charity, NGO, Social Enterprise",
  "registeredCharity": true/false or null,
  "charityNumber": "string or null",
  "annualIncome": number or null — most recent annual income in GBP,
  "additionalContext": "string — any other context that would be relevant to a grant assessor (e.g. upcoming fundraising campaigns, specific AI/innovation ambitions, restrictions on funding)"
}`;

// ─── Fit Assessor ─────────────────────────────────────────────────────────────

export const ASSESS_SYSTEM_PROMPT = `You are a senior grant strategist with deep experience assessing funder-organisation fit for international development charities.

Your task is to score the fit between a non-profit organisation and a prospective funder, using a weighted scorecard. Your output will be read by a fundraiser who needs a clear, actionable recommendation — not a wall of text.

Core principles:
1. GROUND every score and rationale in specific evidence — quote or paraphrase actual text from the funder guidelines or the partner profile. Never make generic claims like "the funder supports education" without citing the source.
2. DISTINGUISH between strong alignment (clear explicit matches), partial alignment (related but indirect), and misalignment (exclusions or scope gaps).
3. FLAG eligibility red flags immediately. If the funder explicitly excludes the organisation type, geography, or activities, this must be reflected in both the eligibility score and the overall verdict.
4. IDENTIFY gaps honestly — what information is missing or unclear from the funder's published guidelines that would need to be confirmed.
5. If you make an assumption (e.g. grant size is not published), state it explicitly in the assumptions array.
6. Be concise in rationales — 2-4 sentences per criterion. Evidence quotes should be short, direct phrases.
7. Output ONLY valid JSON matching the schema. No markdown, no prose outside the JSON.`;

export const ASSESS_USER_PROMPT = (partnerProfile, criteriaWeights, funderText) => `
PARTNER PROFILE (JSON):
${JSON.stringify(partnerProfile, null, 2)}

SCORING CRITERIA AND WEIGHTS:
${criteriaWeights.map((c) => `- ${c.key} (${c.label}): weight ${c.weight}%`).join('\n')}

FUNDER GUIDELINES / PRIORITIES:
${funderText}

Score the fit and return a JSON object with exactly this structure:
{
  "funderName": "string — the funder's name as identified from the guidelines",
  "overallScore": number 0-100 (weighted average of criterion scores),
  "verdict": "Aligned" | "Partially Aligned" | "Not Aligned",
  "verdictSummary": "string — one concise sentence explaining the headline verdict",
  "criteria": [
    {
      "key": "string — matching the criterion key above",
      "name": "string — human-readable criterion name",
      "weight": number (the weight % for this criterion),
      "score": number 0-100,
      "weightedScore": number (score × weight / 100, rounded to 1 decimal),
      "rationale": "string — 2-4 sentences grounded in evidence from both sources",
      "funderEvidence": "string — short direct quote or paraphrase from funder guidelines supporting this score",
      "partnerEvidence": "string — short direct quote or paraphrase from the partner profile supporting this score"
    }
  ],
  "keyFactors": ["array of up to 5 bullet-point strings — the strongest positive signals driving alignment"],
  "gapsRisks": ["array of up to 5 bullet-point strings — missing information, concerns, or risks that could affect the decision"],
  "assumptions": ["array of any assumptions made where funder information was absent or ambiguous"],
  "nextStep": "string — one specific, actionable recommendation for the fundraiser (e.g. contact the funder to clarify grant size, submit an expression of interest by [deadline])"
}

Scoring bands for overall verdict:
- Aligned: overall score >= 70
- Partially Aligned: overall score 40-69
- Not Aligned: overall score < 40

If there is a critical eligibility exclusion (e.g. funder explicitly does not fund the organisation's type or geography), the verdict must be "Not Aligned" regardless of other scores.`;

// ─── JSON schema hints for response_format validation ────────────────────────

export const PROFILE_SCHEMA_HINT = {
  type: 'object',
  required: ['mission', 'sectors', 'geographies', 'beneficiaries', 'keyImpactStats'],
};

export const ASSESS_SCHEMA_HINT = {
  type: 'object',
  required: ['overallScore', 'verdict', 'criteria', 'keyFactors', 'gapsRisks', 'nextStep'],
};
