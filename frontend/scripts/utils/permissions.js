/**
 * Permission utilities
 * Check user permissions from Cognito JWT token attributes
 */

import { getUserAttributes } from '../auth/token-manager.js';

/**
 * Check if current user can move tasks between columns
 * @returns {boolean}
 */
export function canMoveTask() {
  return true;
}

/**
 * Check if current user is an admin
 * @returns {boolean}
 */
export function isAdmin() {
  const attributes = getUserAttributes();
  return attributes?.['custom:isAdmin'] === 'true';
}

/**
 * Get current user ID
 * @returns {string|null}
 */
export function getUserId() {
  const attributes = getUserAttributes();
  return attributes?.sub || null;
}

/**
 * Get current user email
 * @returns {string|null}
 */
export function getUserEmail() {
  const attributes = getUserAttributes();
  return attributes?.email || null;
}

/**
 * Get current user name
 * @returns {string|null}
 */
export function getUserName() {
  const attributes = getUserAttributes();
  return attributes?.name || attributes?.email || 'Unknown User';
}

/**
 * Check if user is authenticated
 * @returns {boolean}
 */
export function isAuthenticated() {
  const attributes = getUserAttributes();
  return attributes !== null && attributes.sub !== undefined;
}
