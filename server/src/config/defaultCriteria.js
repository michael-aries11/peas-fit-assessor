/**
 * Default scoring criteria used in all assessments.
 *
 * This is the single source of truth. It is imported by:
 *   - PartnerProfile.js  — as the schema default for new partners
 *   - seed.js            — to backfill existing partners that have no criteria
 *
 * Weights must sum to 100.
 */
export const DEFAULT_CRITERIA = [
  {
    key: 'thematic_alignment',
    label: 'Funding objectives / thematic alignment',
    weight: 25,
    description: "How closely the funder's stated themes match the partner's work",
  },
  {
    key: 'org_type_fit',
    label: 'Organisation-type fit',
    weight: 20,
    description: 'Does the funder explicitly support non-profits / charities in sub-Saharan Africa?',
  },
  {
    key: 'funding_level',
    label: 'Funding level fit',
    weight: 15,
    description: "Does the funder's typical grant size match the partner's needs?",
  },
  {
    key: 'geographic_focus',
    label: 'Geographic focus',
    weight: 15,
    description: "Does the funder's geographic scope include the partner's operating countries?",
  },
  {
    key: 'mission_correlation',
    label: 'Mission / vision correlation',
    weight: 15,
    description: 'Depth of alignment between mission statements and strategic priorities',
  },
  {
    key: 'eligibility',
    label: 'Eligibility & exclusions',
    weight: 10,
    description: 'No explicit exclusions that would disqualify the partner',
  },
];
