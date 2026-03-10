/**
 * Comments API
 * API calls related to task comments
 */

import { get, post } from './api-client.js';

/**
 * Create a comment on a task
 * @param {string} taskId - Task ID
 * @param {string} text - Comment text
 * @returns {Promise<Object>} Created comment
 */
export async function createComment(taskId, text) {
  return post(`/tasks/${taskId}/comments`, { text });
}

/**
 * Get all comments for a task
 * @param {string} taskId - Task ID
 * @returns {Promise<Object>} List of comments
 */
export async function getComments(taskId) {
  return get(`/tasks/${taskId}/comments`);
}
