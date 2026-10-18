'use strict';

// Zoho Recruit → ScoringInput — Phase C, task C4 (C4.1/C4.2).
// Pure mapping: no network, no writes. Missing or malformed fields degrade to safe defaults.

/**
 * @typedef {object} JobRequirements
 * @property {string[]} required_skills
 * @property {number} min_experience
 * @property {string[]} title_keywords
 */

/**
 * @typedef {object} ScoringInput
 * @property {string} candidate_id
 * @property {string} name
 * @property {string[]} skills
 * @property {number} experience_years
 * @property {string} current_title
 * @property {string} education
 * @property {JobRequirements} job_requirements
 */

/**
 * Split a Zoho Skill_Set value into skill names.
 * Accepts a comma-separated string, an array (multi-select), or empty values.
 * @param {unknown} value
 * @returns {string[]}
 */
function splitSkills(value) {
    if (Array.isArray(value)) {
        return value.flatMap(splitSkills);
    }
    if (typeof value !== 'string') {
        return [];
    }
    return value
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean);
}

/**
 * Parse Years_of_Experience into a non-negative number.
 * Handles numbers, numeric strings, and strings such as "5 years" or "5,5".
 * @param {unknown} value
 * @returns {number}
 */
function parseYearsExperience(value) {
    if (typeof value === 'number') {
        return Number.isFinite(value) && value > 0 ? value : 0;
    }
    if (typeof value !== 'string') {
        return 0;
    }

    const normalized = value.trim().replace(/^(\d+),(\d+)$/, '$1.$2');
    const match = normalized.match(/\d+(?:\.\d+)?/);
    if (!match) {
        return 0;
    }

    const years = Number(match[0]);
    return Number.isFinite(years) ? years : 0;
}

function text(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function normalizedSkills(value) {
    return splitSkills(value).map((skill) => skill.toLowerCase());
}

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Map a Zoho Recruit candidate record to the scoring engine's input shape (C4.1).
 * Empty or missing fields become '' / [] / 0 instead of throwing (C4.2).
 * @param {object|null|undefined} candidate
 * @param {object|null|undefined} [jobDescription]
 * @returns {ScoringInput}
 */
function extractScoringInput(candidate, jobDescription) {
    const source = isPlainObject(candidate) ? candidate : {};
    const requirements = isPlainObject(jobDescription) ? jobDescription : {};
    const firstName = text(source.First_Name);
    const lastName = text(source.Last_Name);

    return {
        candidate_id: source.id === undefined || source.id === null ? '' : String(source.id),
        name: [firstName, lastName].filter(Boolean).join(' '),
        skills: normalizedSkills(source.Skill_Set),
        experience_years: parseYearsExperience(source.Years_of_Experience),
        current_title: text(source.Current_Job_Title),
        education: text(source.Education),
        job_requirements: {
            required_skills: normalizedSkills(requirements.required_skills),
            min_experience: parseYearsExperience(requirements.min_experience),
            title_keywords: normalizedSkills(requirements.title_keywords)
        }
    };
}

module.exports = { extractScoringInput };
