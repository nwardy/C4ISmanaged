/**
 * Boards API
 * API calls related to board management
 */

import { get, post, del } from './api-client.js';

/**
 * Create a new board
 * @param {string} name - Board name
 * @param {string} description - Board description
 * @returns {Promise<Object>} Created board
 */
export async function createBoard(name, description = '') {
  return post('/boards', { name, description });
}

/**
 * Get all boards
 * @returns {Promise<Object>} List of boards
 */
export async function getBoards() {
  return get('/boards');
}

/**
 * Get a single board with tasks
 * @param {string} boardId - Board ID
 * @returns {Promise<Object>} Board with tasks
 */
export async function getBoard(boardId) {
  return get(`/boards/${boardId}`);
}

/**
 * Delete a board
 * @param {string} boardId - Board ID
 * @returns {Promise<Object>} Deletion result
 */
export async function deleteBoard(boardId) {
  return del(`/boards/${boardId}`);
}
