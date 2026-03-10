/**
 * Tasks API
 * API calls related to task management
 */

import { post, put, del } from './api-client.js';

/**
 * Create a new task
 * @param {string} boardId - Board ID
 * @param {string} columnId - Column ID
 * @param {Object} taskData - Task data (title, description, priority, assignee)
 * @returns {Promise<Object>} Created task
 */
export async function createTask(boardId, columnId, taskData) {
  return post(`/boards/${boardId}/tasks`, {
    columnId,
    ...taskData
  });
}

/**
 * Update task details
 * @param {string} taskId - Task ID
 * @param {Object} updates - Fields to update (title, description, assignee, priority)
 * @returns {Promise<Object>} Updated task
 */
export async function updateTask(taskId, updates) {
  return put(`/tasks/${taskId}`, updates);
}

/**
 * Move task to different column or reorder
 * @param {string} taskId - Task ID
 * @param {string} newColumnId - New column ID
 * @param {number} newOrder - New order value
 * @returns {Promise<Object>} Updated task
 */
export async function moveTask(taskId, newColumnId, newOrder) {
  return put(`/tasks/${taskId}/move`, {
    columnId: newColumnId,
    order: newOrder
  });
}

/**
 * Delete a task
 * @param {string} taskId - Task ID
 * @returns {Promise<Object>} Deletion result
 */
export async function deleteTask(taskId) {
  return del(`/tasks/${taskId}`);
}
