/**
 * Task Card Component
 * Renders and manages task cards
 */

import { createElement, escapeHtml } from '../utils/dom-helpers.js';

/**
 * Create a task card element
 * @param {Object} task - Task data
 * @param {boolean} draggable - Whether card should be draggable
 * @param {string} assigneeLabel - Display name for assignee
 * @returns {HTMLElement} Task card element
 */
export function createTaskCard(task, draggable = false, assigneeLabel = '') {
  const card = createElement('div', [
    'task-card',
    `priority-${task.priority.toLowerCase()}`,
    draggable ? 'draggable' : 'no-drag'
  ]);

  card.dataset.taskId = task.taskId;
  card.dataset.columnId = task.columnId;
  card.dataset.order = task.order;

  if (draggable) {
    card.draggable = true;
  }

  // Task title
  const title = createElement(
    'div',
    'task-card-title',
    escapeHtml(task.title)
  );

  // Task meta information
  const meta = createElement('div', 'task-card-meta');

  // Priority badge
  const priority = createElement(
    'span',
    ['task-card-priority', task.priority.toLowerCase()],
    escapeHtml(task.priority)
  );
  meta.appendChild(priority);

  // Assignee if present
  if (task.assignee) {
    const assignee = createElement(
      'span',
      'task-card-assignee',
      `Assigned to: ${escapeHtml(assigneeLabel || task.assignee)}`
    );
    meta.appendChild(assignee);
  }

  card.appendChild(title);
  card.appendChild(meta);

  return card;
}

/**
 * Update an existing task card
 * @param {string} taskId - Task ID
 * @param {Object} updates - Updated task data
 */
export function updateTaskCard(taskId, updates) {
  const card = document.querySelector(`[data-task-id="${taskId}"]`);
  if (!card) return;

  // Update title
  if (updates.title) {
    const titleEl = card.querySelector('.task-card-title');
    if (titleEl) {
      titleEl.textContent = updates.title;
    }
  }

  // Update priority
  if (updates.priority) {
    card.classList.remove('priority-low', 'priority-medium', 'priority-high');
    card.classList.add(`priority-${updates.priority.toLowerCase()}`);

    const priorityEl = card.querySelector('.task-card-priority');
    if (priorityEl) {
      priorityEl.className = `task-card-priority ${updates.priority.toLowerCase()}`;
      priorityEl.textContent = updates.priority;
    }
  }

  // Update assignee
  if ('assignee' in updates) {
    const meta = card.querySelector('.task-card-meta');
    const existingAssignee = card.querySelector('.task-card-assignee');

    // Remove existing assignee element if present
    if (existingAssignee) {
      existingAssignee.remove();
    }

    // Add new assignee element if assignee is set
    if (updates.assignee && meta) {
      const assigneeEl = createElement(
        'span',
        'task-card-assignee',
        `Assigned to: ${escapeHtml(updates.assigneeName || updates.assignee)}`
      );
      meta.appendChild(assigneeEl);
    }
  }

  // Update dataset
  if (updates.columnId) {
    card.dataset.columnId = updates.columnId;
  }
  if (updates.order !== undefined) {
    card.dataset.order = updates.order;
  }
}

/**
 * Remove a task card from DOM
 * @param {string} taskId - Task ID
 */
export function removeTaskCard(taskId) {
  const card = document.querySelector(`[data-task-id="${taskId}"]`);
  if (card) {
    card.remove();
  }
}

/**
 * Get task data from card element
 * @param {HTMLElement} card - Task card element
 * @returns {Object} Task data
 */
export function getTaskDataFromCard(card) {
  return {
    taskId: card.dataset.taskId,
    columnId: card.dataset.columnId,
    order: parseInt(card.dataset.order, 10)
  };
}
