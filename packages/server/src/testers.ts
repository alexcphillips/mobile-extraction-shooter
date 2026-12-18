/*
 * Tester accounts (migrations/0020_tester_accounts.sql): scripted players on the live server,
 * marked by scripts/mark-tester.mjs. They play like anyone, but the rankings and the admin
 * board leave them out, so a load test never shows up as a player.
 */

/** The tester accounts' ids, as a subquery: `account_id NOT IN ${TESTERS}`. */
export const TESTERS = '(SELECT id FROM accounts WHERE tester = 1)';
