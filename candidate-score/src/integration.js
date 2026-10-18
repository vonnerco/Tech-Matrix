'use strict';

// Orchestrator — post-C4 end-to-end wiring (pull, extract, score, write back).
// Not part of a numbered Phase C subtask. Until wired, `npm start` reports what is pending.

const { getAccessToken } = require('./auth');
const { getCandidatesForJob } = require('./zoho-client');
const { scoreCandidate } = require('./scoring-engine');

const PENDING = 'Integration orchestrator is not implemented yet (after C3/C4)';

/**
 * Run the read/scoring flow for one job opening.
 * @param {object} [options]
 * @param {string|number} [options.jobId]
 * @returns {Promise<object>}
 */
async function main(options = {}) {
    void getAccessToken;
    void getCandidatesForJob;
    void scoreCandidate;
    void options;
    throw new Error(PENDING);
}

module.exports = { main };

if (require.main === module) {
    main()
        .then(() => {
            console.log('Integration finished.');
        })
        .catch((error) => {
            console.error(error.message);
            process.exitCode = 1;
        });
}
