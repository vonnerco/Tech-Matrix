'use strict';

// Unit tests for Phase C, task C4: C4.1/C4.2 mapping and the C4.3 contract.
// Usage: npm test

const assert = require('node:assert/strict');
const { extractScoringInput } = require('../src/scoring-input');
const { validateScoringInput } = require('../src/scoring-engine');

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed += 1;
        console.log(`PASS  ${name}`);
    } catch (error) {
        failed += 1;
        console.error(`FAIL  ${name} — ${error.message}`);
    }
}

function expected(overrides = {}) {
    return {
        candidate_id: '',
        name: '',
        skills: [],
        experience_years: 0,
        current_title: '',
        education: '',
        job_requirements: {
            required_skills: [],
            min_experience: 0,
            title_keywords: []
        },
        ...overrides
    };
}

console.log('Candidate Score — scoring input tests\n');

test('skills: comma-separated string is trimmed and lowercased', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: 'Python, Django, AWS' }),
        expected({ skills: ['python', 'django', 'aws'] })
    );
});

test('skills: trims whitespace and drops empty entries', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: ' Python , , Django , ' }),
        expected({ skills: ['python', 'django'] })
    );
});

test('skills: multi-select array', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: ['React', 'Node'] }),
        expected({ skills: ['react', 'node'] })
    );
});

test('skills: array entries containing commas', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: ['React', 'Node, TypeScript'] }),
        expected({ skills: ['react', 'node', 'typescript'] })
    );
});

test('experience: number', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Years_of_Experience: 7 }),
        expected({ experience_years: 7 })
    );
});

test('experience: decimal string', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Years_of_Experience: '5.5' }),
        expected({ experience_years: 5.5 })
    );
});

test('experience: comma decimal', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Years_of_Experience: '5,5' }),
        expected({ experience_years: 5.5 })
    );
});

test('experience: prose string', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Years_of_Experience: '5 years' }),
        expected({ experience_years: 5 })
    );
});

test('experience: negative value clamps to zero', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Years_of_Experience: -2 }),
        expected({ experience_years: 0 })
    );
});

test('identity fields: id, name, title, education', () => {
    assert.deepStrictEqual(
        extractScoringInput({
            id: '1234567890',
            First_Name: 'Sarah',
            Last_Name: 'Chen',
            Current_Job_Title: 'Senior Backend Engineer',
            Education: 'MS Computer Science, Stanford'
        }),
        expected({
            candidate_id: '1234567890',
            name: 'Sarah Chen',
            current_title: 'Senior Backend Engineer',
            education: 'MS Computer Science, Stanford'
        })
    );
});

test('identity fields: missing last name and whitespace are handled', () => {
    assert.deepStrictEqual(
        extractScoringInput({ First_Name: '  Sarah  ', Last_Name: '   ' }),
        expected({ name: 'Sarah' })
    );
});

test('missing fields do not throw', () => {
    assert.deepStrictEqual(extractScoringInput({}), expected());
});

test('empty fields do not throw', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: '', Years_of_Experience: '' }),
        expected()
    );
});

test('null fields do not throw', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: null, Years_of_Experience: null }),
        expected()
    );
});

test('whitespace-only skills do not throw', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: '   ', Years_of_Experience: '   ' }),
        expected()
    );
});

test('empty skills array does not throw', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: [], Years_of_Experience: 0 }),
        expected()
    );
});

test('null candidate does not throw', () => {
    assert.deepStrictEqual(extractScoringInput(null), expected());
});

test('unexpected field types do not throw', () => {
    assert.deepStrictEqual(
        extractScoringInput({ Skill_Set: 42, Years_of_Experience: {} }),
        expected()
    );
});

test('job description maps requirements', () => {
    assert.deepStrictEqual(
        extractScoringInput(null, {
            required_skills: 'Python, AWS',
            min_experience: '3 years',
            title_keywords: ['Backend', 'Senior']
        }),
        expected({
            job_requirements: {
                required_skills: ['python', 'aws'],
                min_experience: 3,
                title_keywords: ['backend', 'senior']
            }
        })
    );
});

test('missing job description yields empty requirements', () => {
    assert.deepStrictEqual(
        extractScoringInput({ First_Name: 'Sarah' }),
        expected({ name: 'Sarah' })
    );
});

test('malformed job description yields empty requirements', () => {
    assert.deepStrictEqual(
        extractScoringInput({ First_Name: 'Sarah' }, 'not-an-object'),
        expected({ name: 'Sarah' })
    );
});

console.log('\nScoring engine contract tests (C4.3)\n');

function expectValid(input) {
    assert.deepStrictEqual(validateScoringInput(input), { ok: true, errors: [] });
}

function expectInvalid(input, fragment) {
    const result = validateScoringInput(input);
    assert.equal(result.ok, false);
    assert.ok(
        result.errors.some((error) => error.includes(fragment)),
        `expected an error containing "${fragment}", got ${JSON.stringify(result.errors)}`
    );
}

test('contract: mapped Zoho candidate is valid', () => {
    expectValid(
        extractScoringInput(
            {
                id: '1234567890',
                First_Name: 'Sarah',
                Last_Name: 'Chen',
                Skill_Set: 'Python, AWS',
                Years_of_Experience: 6
            },
            { required_skills: ['Python'], min_experience: 3 }
        )
    );
});

test('contract: empty mapped input is valid', () => {
    expectValid(extractScoringInput(null));
});

test('contract: null is rejected', () => {
    expectInvalid(null, 'plain object');
});

test('contract: missing keys are rejected', () => {
    expectInvalid({}, 'missing required key');
});

test('contract: non-string identity fields are rejected', () => {
    expectInvalid(
        { ...expected(), candidate_id: 123, name: null },
        'candidate_id must be a string'
    );
});

test('contract: non-array skills are rejected', () => {
    expectInvalid({ ...expected(), skills: 'python' }, 'skills must be an array');
});

test('contract: empty, untrimmed, or uppercase skills are rejected', () => {
    expectInvalid({ ...expected(), skills: [''] }, 'non-empty string');
    expectInvalid({ ...expected(), skills: [' python '] }, 'trimmed and lowercase');
    expectInvalid({ ...expected(), skills: ['Python'] }, 'trimmed and lowercase');
});

test('contract: non-numeric or negative experience is rejected', () => {
    expectInvalid(
        { ...expected(), experience_years: '3' },
        'experience_years must be a finite, non-negative number'
    );
    expectInvalid(
        { ...expected(), experience_years: -1 },
        'experience_years must be a finite, non-negative number'
    );
    expectInvalid(
        { ...expected(), experience_years: Number.NaN },
        'experience_years must be a finite, non-negative number'
    );
});

test('contract: unexpected top-level keys are rejected', () => {
    expectInvalid(
        { ...expected(), yearsExperience: 0 },
        'unexpected key: yearsExperience'
    );
});

test('contract: job_requirements must be a plain object', () => {
    expectInvalid(
        { ...expected(), job_requirements: [] },
        'job_requirements must be a plain object'
    );
});

test('contract: job_requirements missing keys are rejected', () => {
    expectInvalid(
        { ...expected(), job_requirements: {} },
        'missing required key: job_requirements.required_skills'
    );
});

test('contract: job_requirements unexpected keys are rejected', () => {
    expectInvalid(
        {
            ...expected(),
            job_requirements: {
                required_skills: [],
                min_experience: 0,
                title_keywords: [],
                extra: true
            }
        },
        'unexpected key: job_requirements.extra'
    );
});

test('contract: invalid job_requirements values are rejected', () => {
    expectInvalid(
        {
            ...expected(),
            job_requirements: {
                required_skills: 'python',
                min_experience: '3',
                title_keywords: ['Backend']
            }
        },
        'job_requirements.required_skills must be an array'
    );
    expectInvalid(
        {
            ...expected(),
            job_requirements: {
                required_skills: [],
                min_experience: '3',
                title_keywords: []
            }
        },
        'job_requirements.min_experience must be a finite, non-negative number'
    );
    expectInvalid(
        {
            ...expected(),
            job_requirements: {
                required_skills: [],
                min_experience: 0,
                title_keywords: ['Backend']
            }
        },
        'job_requirements.title_keywords[0] must be trimmed and lowercase'
    );
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) {
    process.exitCode = 1;
}
