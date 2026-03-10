/**
 * Users API
 * API calls related to user management
 */

import { get } from './api-client.js';

/**
 * Get all users
 * @returns {Promise<Object>} List of users
 */
export async function getUsers() {
  return get('/users');
}
