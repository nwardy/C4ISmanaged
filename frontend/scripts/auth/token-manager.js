/**
 * Token Manager
 * Manages JWT tokens in localStorage and extracts user attributes
 */

const TOKEN_KEY = 'jira_clone_id_token';
const REFRESH_TOKEN_KEY = 'jira_clone_refresh_token';
const ACCESS_TOKEN_KEY = 'jira_clone_access_token';

/**
 * Store tokens in localStorage
 * @param {string} idToken - ID token (JWT)
 * @param {string} accessToken - Access token
 * @param {string} refreshToken - Refresh token
 */
export function setTokens(idToken, accessToken, refreshToken) {
  localStorage.setItem(TOKEN_KEY, idToken);
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

/**
 * Get ID token from localStorage
 * @returns {string|null}
 */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Get access token from localStorage
 * @returns {string|null}
 */
export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/**
 * Get refresh token from localStorage
 * @returns {string|null}
 */
export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/**
 * Clear all tokens from localStorage
 */
export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/**
 * Parse JWT token and extract payload
 * @param {string} token - JWT token
 * @returns {Object|null} Decoded payload
 */
function parseJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Error parsing JWT:', error);
    return null;
  }
}

/**
 * Extract user attributes from stored ID token
 * @returns {Object|null} User attributes including custom attributes
 */
export function getUserAttributes() {
  const token = getToken();
  if (!token) {
    return null;
  }

  const payload = parseJwt(token);
  if (!payload) {
    return null;
  }

  return {
    sub: payload.sub,
    email: payload.email,
    name: payload.name,
    'custom:canMoveTask': payload['custom:canMoveTask'],
    'custom:isAdmin': payload['custom:isAdmin']
  };
}

/**
 * Check if token is expired
 * @param {string} token - JWT token
 * @returns {boolean}
 */
export function isTokenExpired(token) {
  if (!token) {
    return true;
  }

  const payload = parseJwt(token);
  if (!payload || !payload.exp) {
    return true;
  }

  // Check if token expires in next 5 minutes
  const expirationTime = payload.exp * 1000;
  const now = Date.now();
  const bufferTime = 5 * 60 * 1000; // 5 minutes

  return expirationTime - now < bufferTime;
}

/**
 * Check if user is authenticated (has valid token)
 * @returns {boolean}
 */
export function isAuthenticated() {
  const token = getToken();
  return token !== null && !isTokenExpired(token);
}
