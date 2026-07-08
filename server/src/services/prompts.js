/**
 * Prompts for the three OpenAI calls:
 *   1. buildProfile      — condense grantee (partner) docs into a Markdown profile
 *   2. buildFunderProfile — condense grantor (funder) docs into a Markdown profile
 *   3. assessFit         — score fit between the two profiles (output JSON)
 */

// ─── Grantee / Partner Profile Builder ───────────────────────────────────────

export const PROFILE_SYSTEM_PROMPT = `You are an expert in international development, non-profit fundraising, and grant analysis.
Your task is to read one or more documents from a non-profit organisation and produce a clear, well-structured Markdown profile that will be used to assess fit with potential funders.

Rules:
- Be specific and evidence-based. Extract real figures, named programmes, and cited geographies — no vague generalisations.
- Where documents conflict, treat the most recent Annual Report as authoritative.
- If a field cannot be determined from the documents, write "Not stated" rather than omitting the section.
- Do NOT invent information. State only what is evidenced in the source material.
- Output ONLY a Markdown document — no JSON, no preamble, no explanation outside the Markdown.`

export const PROFILE_USER_PROMPT = (orgName, rawText) => `
Organisation name: ${orgName}

Below are the source documents. Extract the structured profile and return it as a Markdown document using exactly the headings and structure shown below. Fill each section with specific, evidence-based detail from the documents.

SOURCE DOCUMENTS:
${rawText}

Return a Markdown document with EXACTLY this structure (use the same heading levels):

# ${orgName} — Grantee Profile

## Mission
<!-- One or two sentences stating the organisation's mission -->

## Vision
<!-- The organisation's stated long-term vision or goal -->

## Organisation Type
<!-- e.g. Registered Charity, NGO, Social Enterprise. Include charity number if found -->

## Sectors
<!-- Bullet list of thematic sectors, e.g.: -->
- Education
- Girls' Education

## Geographies
<!-- Bullet list of countries or regions where the organisation works -->

## Beneficiaries
<!-- Who the organisation primarily serves -->

## Funding Needs
<!-- Realistic grant size range in GBP and a 1-2 sentence narrative on how funding is used -->

**Typical grant ask:** £X,000 – £X,000
**Narrative:** ...

## Current & Recent Funders
<!-- Bullet list of named funders from the documents -->

## Key Impact Statistics
<!-- Up to 8 specific, quantified impact statements from the documents -->
- ...

## Strategic Priorities
<!-- Up to 6 current strategic priorities or focus areas -->
- ...

## Theory of Change / Approach
<!-- How the organisation achieves impact: core delivery model, key programmes, pedagogy or methodology, community engagement approach, and what makes it distinctive -->

## Financial Health
<!-- Most recent annual expenditure figure; reserves level; income diversification (proportion from grants vs. earned income vs. government); any commentary on financial sustainability -->

## Partnerships & Networks
<!-- Key delivery partners, consortia memberships, academic or research collaborations, government relationships, and sector networks the organisation belongs to -->

## Advocacy & Policy Work
<!-- Any policy engagement, campaigns, systemic-change initiatives, or influencing work beyond direct service delivery. Write "Not stated" if not evidenced. -->

## Track Record with Funders
<!-- History of grant renewals, multi-year funding relationships, notable long-term funders, or evidence of funder confidence (e.g. unrestricted grants, increased grant sizes) -->

## Annual Income
<!-- Most recent annual income figure with year, or "Not stated" -->

## Additional Context
<!-- Any other context relevant to a grant assessor: upcoming campaigns, AI/innovation ambitions, restrictions on funding, recent changes, etc. -->
`

// ─── Grantor / Funder Profile Builder ────────────────────────────────────────

export const FUNDER_PROFILE_SYSTEM_PROMPT = `You are an expert grant researcher specialising in philanthropic funding for international development.
Your task is to read published guidelines, priorities, and any other material from a grant-making foundation and produce a clear, well-structured Markdown profile that fundraisers can use to assess fit.

Rules:
- Be specific and evidence-based — extract named programme areas, explicit eligibility criteria, stated exclusions, and published grant ranges.
- If a field cannot be determined from the documents, write "Not stated" rather than omitting the section.
- Do NOT invent information. State only what is evidenced in the source material.
- Output ONLY a Markdown document — no JSON, no preamble, no explanation outside the Markdown.`

export const FUNDER_PROFILE_USER_PROMPT = (funderName, rawText) => `
Funder name: ${funderName}

Below are the source materials (guidelines, website text, annual reports, etc.). Extract the structured funder profile and return it as a Markdown document using exactly the headings and structure shown below.

SOURCE MATERIALS:
${rawText}

Return a Markdown document with EXACTLY this structure:

# ${funderName} — Funder Profile

## About
<!-- Brief description of the foundation: history, mission, type (family foundation, corporate, government, etc.) -->

## Funding Themes & Objectives
<!-- Bullet list of the funder's stated programme areas and strategic themes -->
- ...

## Geographic Focus
<!-- Countries, regions, or continents the funder prioritises. Note any exclusions -->

## Eligible Organisation Types
<!-- Who can apply: registered charities, NGOs, social enterprises, universities, etc. Note any restrictions -->

## Typical Grant Size
<!-- Published grant ranges or typical award amounts in GBP (or original currency). Note multi-year availability if mentioned -->

**Range:** £X,000 – £X,000
**Notes:** ...

## Exclusions & Ineligibility
<!-- Explicit exclusions: what the funder will NOT fund (sectors, org types, geographies, activities) -->
- ...

## Application Process & Deadlines
<!-- How to apply, deadlines, expressions of interest, open/closed cycles -->

## Notable Priorities & Recent Grants
<!-- Any stated strategic priorities for the current period; examples of recently funded work if available -->

## Funding Cycle & Frequency
<!-- Open calls vs. invitation-only; rolling vs. annual or bi-annual cycles; next known deadline or application window. Write "Not stated" if not evidenced. -->

## Co-funding & Match Requirements
<!-- Whether the funder requires or prefers co-funding, matched contributions, or consortium applications. Write "Not stated" if not evidenced. -->

## Reporting & Compliance
<!-- Narrative and financial reporting expectations; due-diligence or safeguarding requirements; any known administrative burden the grant entails. Write "Not stated" if not evidenced. -->

## Relationship Style
<!-- Transactional grant-maker vs. active partnership (capacity building, convening, strategic input, mentoring). Write "Not stated" if not evidenced. -->

## Similar Funded Organisations
<!-- Named examples of comparable grantees from the funder's public portfolio; indicates what "good fit" looks like to this funder. Write "Not stated" if not evidenced. -->

## Additional Context
<!-- Relationship history with PEAS or similar organisations; any nuances a fundraiser should know -->
`

// ─── Fit Assessor ─────────────────────────────────────────────────────────────

export const ASSESS_SYSTEM_PROMPT = `You are a senior grant strategist with deep experience assessing funder-organisation fit for international development charities.

Your task is to score the fit between a non-profit organisation and a prospective funder, using a weighted scorecard. Your output will be read by a fundraiser who needs a clear, actionable recommendation — not a wall of text.

Core principles:
1. GROUND every score and rationale in specific evidence — quote or paraphrase actual text from the funder guidelines or the partner profile. Never make generic claims like "the funder supports education" without citing the source.
2. SCORE GENEROUSLY where there is thematic overlap or indirect alignment. A funder who supports education broadly may well fund a specific girls' education programme; a funder focused on sub-Saharan Africa may well fund work in Uganda specifically. Reserve low scores (below 40) for clear scope gaps or explicit exclusions — not for cases where the match is indirect but plausible.
3. NOTE eligibility concerns for the fundraiser to verify — only treat an exclusion as disqualifying if it is explicit and unambiguous in the funder's published materials. Ambiguity is not an exclusion.
4. ASSUME OPENNESS when funder guidelines are thin, silent, or unclear on a dimension — score that criterion at a neutral-to-positive level and flag it as an assumption rather than penalising the score.
5. IDENTIFY gaps and uncertainties — what information is missing or would need to be confirmed — but express these as things to verify, not as reasons to lower scores.
6. If you make an assumption (e.g. grant size is not published), state it explicitly in the assumptions array.
7. Be concise in rationales — 2-4 sentences per criterion. Evidence quotes should be short, direct phrases.
8. Output ONLY valid JSON matching the schema. No markdown, no prose outside the JSON.`

export const ASSESS_USER_PROMPT = (
  partnerMarkdown,
  criteriaWeights,
  funderText,
) => `
PARTNER / GRANTEE PROFILE (Markdown):
${partnerMarkdown}

SCORING CRITERIA AND WEIGHTS:
${criteriaWeights.map((c) => `- ${c.key} (${c.label}): weight ${c.weight}%`).join("\n")}

FUNDER / GRANTOR GUIDELINES & PROFILE:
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
- Aligned: overall score >= 65
- Partially Aligned: overall score 35-64
- Not Aligned: overall score < 35

Only use "Not Aligned" when there is a clear, explicit eligibility exclusion (e.g. the funder's published materials explicitly state they do not fund the organisation's type, geography, or sector). Ambiguity or thin guidelines are NOT grounds for "Not Aligned".`
