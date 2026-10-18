'use strict';

// Scoring engine — Phase C, task C4 (C4.3 contract).
// Pure functions: no network, no Zoho types. Input is what extractScoringInput() produces.
// scoreCandidate() remains a post-C4 scaffold for the end-to-end scoring flow.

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

const REQUIRED_KEYS = [
    'candidate_id',
    'name',
    'skills',
    'experience_years',
    'current_title',
    'education',
    'job_requirements'
];
const JOB_REQUIRED_KEYS = ['required_skills', 'min_experience', 'title_keywords'];

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function checkKeys(object, required, label, errors) {
    for (const key of required) {
        if (!(key in object)) {
            errors.push(`missing required key: ${label}${key}`);
        }
    }
    for (const key of Object.keys(object)) {
        if (!required.includes(key)) {
            errors.push(`unexpected key: ${label}${key}`);
        }
    }
}

function checkSkillArray(value, label, errors) {
    if (!Array.isArray(value)) {
        errors.push(`${label} must be an array`);
        return;
    }
    value.forEach((skill, index) => {
        if (typeof skill !== 'string' || skill.length === 0) {
            errors.push(`${label}[${index}] must be a non-empty string`);
        } else if (skill !== skill.trim() || skill !== skill.toLowerCase()) {
            errors.push(`${label}[${index}] must be trimmed and lowercase`);
        }
    });
}

function checkExperience(value, label, errors) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        errors.push(`${label} must be a finite, non-negative number`);
    }
}

/**
 * Check that a value matches the ScoringInput contract without throwing (C4.3).
 * @param {unknown} input
 * @returns {{ ok: boolean, errors: string[] }}
 */
function validateScoringInput(input) {
    if (!isPlainObject(input)) {
        return { ok: false, errors: ['input must be a plain object'] };
    }

    const errors = [];
    checkKeys(input, REQUIRED_KEYS, '', errors);

    for (const key of ['candidate_id', 'name', 'current_title', 'education']) {
        if (key in input && typeof input[key] !== 'string') {
            errors.push(`${key} must be a string`);
        }
    }

    if ('skills' in input) {
        checkSkillArray(input.skills, 'skills', errors);
    }

    if ('experience_years' in input) {
        checkExperience(input.experience_years, 'experience_years', errors);
    }

    if ('job_requirements' in input) {
        const requirements = input.job_requirements;
        if (!isPlainObject(requirements)) {
            errors.push('job_requirements must be a plain object');
        } else {
            checkKeys(requirements, JOB_REQUIRED_KEYS, 'job_requirements.', errors);
            if ('required_skills' in requirements) {
                checkSkillArray(
                    requirements.required_skills,
                    'job_requirements.required_skills',
                    errors
                );
            }
            if ('min_experience' in requirements) {
                checkExperience(
                    requirements.min_experience,
                    'job_requirements.min_experience',
                    errors
                );
            }
            if ('title_keywords' in requirements) {
                checkSkillArray(
                    requirements.title_keywords,
                    'job_requirements.title_keywords',
                    errors
                );
            }
        }
    }

    return { ok: errors.length === 0, errors };
}

/**
 * Throw a descriptive error when a value does not match the ScoringInput contract.
 * @param {unknown} input
 * @returns {ScoringInput} the same input, for chaining
 */
function assertScoringInput(input) {
    const { ok, errors } = validateScoringInput(input);
    if (!ok) {
        const error = new Error(`Invalid scoring input: ${errors.join('; ')}`);
        error.name = 'ScoringInputError';
        error.errors = errors;
        throw error;
    }
    return input;
}

/**
 * Score one candidate against role requirements.
 * @param {ScoringInput} input
 * @returns {{ score: number, breakdown: object }}
 */
function scoreCandidate(input) {
    void input;
    throw new Error('scoreCandidate() is not implemented yet (after C4)');
}

module.exports = { scoreCandidate, validateScoringInput, assertScoringInput };
