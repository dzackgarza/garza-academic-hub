/**
 * Single source of truth for the site's URL base path.
 * Both vite.config.ts and compile.cjs derive their base from here.
 *
 * - vite.config.ts uses BASE_PATH + '/' (Vite requires trailing slash)
 * - compile.cjs uses BASE_PATH directly for href prefix concatenation
 */
const BASE_PATH = '/website';

module.exports = { BASE_PATH };
