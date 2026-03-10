/**
 * Modal Component
 * Task detail modal with comments
 */

import { createElement, clearElement, escapeHtml, formatDate, showToast } from '../utils/dom-helpers.js';
import { getComments, createComment } from '../api/comments-api.js';
import { updateTask, deleteTask } from '../api/tasks-api.js';
import { getUsers } from '../api/users-api.js';
import { handleApiError } from '../api/api-client.js';
import { updateTaskCard, removeTaskCard } from './task-card.js';
import { removeTaskFromState } from '../app.js';

let currentTaskId = null;
let currentTask = null;
let allUsers = [];

/**
 * Open task detail modal
 * @param {string} taskId - Task ID
 * @param {Object} task - Task object
 */
export async function openModal(taskId, task) {
  currentTaskId = taskId;
  currentTask = task;

  // Create modal backdrop
  const backdrop = createElement('div', 'modal-backdrop');
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeModal();
    }
  });

  // Create modal
  const modal = createElement('div', 'modal');

  // Modal header
  const header = createElement('div', 'modal-header');
  const title = createElement('h2', 'modal-title', 'Task Details');
  const closeBtn = createElement('button', 'modal-close', '&times;');
  closeBtn.addEventListener('click', closeModal);
  header.appendChild(title);
  header.appendChild(closeBtn);

  // Modal body
  const body = createElement('div', 'modal-body');
  body.id = 'modal-body';

  // Modal footer
  const footer = createElement('div', 'modal-footer');
  const deleteBtn = createElement('button', ['btn', 'btn-danger'], 'Delete Task');
  deleteBtn.addEventListener('click', handleDeleteTask);
  const closeFooterBtn = createElement('button', ['btn', 'btn-secondary'], 'Close');
  closeFooterBtn.addEventListener('click', closeModal);
  footer.appendChild(deleteBtn);
  footer.appendChild(closeFooterBtn);

  modal.appendChild(header);
  modal.appendChild(body);
  modal.appendChild(footer);
  backdrop.appendChild(modal);

  document.body.appendChild(backdrop);

  // Load modal content
  await renderTaskDetails(task);
  await loadUsers();
  await loadComments();
}

/**
 * Close modal
 */
export function closeModal() {
  const backdrop = document.querySelector('.modal-backdrop');
  if (backdrop) {
    backdrop.remove();
  }
  currentTaskId = null;
  currentTask = null;
}

/**
 * Render task details in modal
 * @param {Object} task - Task object
 */
async function renderTaskDetails(task) {
  const body = document.getElementById('modal-body');
  clearElement(body);

  const container = createElement('div', 'task-detail-header');

  // Main content
  const main = createElement('div', 'task-detail-main');

  // Title (editable)
  const titleGroup = createElement('div', 'form-group');
  const titleLabel = createElement('label', 'form-label', 'Title');
  const titleInput = createElement('input', 'form-input');
  titleInput.type = 'text';
  titleInput.value = task.title;
  titleInput.id = 'task-title-input';
  titleGroup.appendChild(titleLabel);
  titleGroup.appendChild(titleInput);

  // Description (editable)
  const descGroup = createElement('div', 'form-group');
  const descLabel = createElement('label', 'form-label', 'Description');
  const descTextarea = createElement('textarea', 'form-textarea');
  descTextarea.value = task.description || '';
  descTextarea.id = 'task-description-input';
  descGroup.appendChild(descLabel);
  descGroup.appendChild(descTextarea);

  // Save button
  const saveBtn = createElement('button', ['btn', 'btn-primary'], 'Save Changes');
  saveBtn.addEventListener('click', handleSaveTask);

  main.appendChild(titleGroup);
  main.appendChild(descGroup);
  main.appendChild(saveBtn);

  // Sidebar with metadata
  const sidebar = createElement('div', 'task-detail-sidebar');

  // Priority
  const priorityField = createElement('div', 'task-detail-field');
  const priorityLabel = createElement('div', 'task-detail-label', 'Priority');
  const prioritySelect = createElement('select', 'form-select');
  prioritySelect.id = 'task-priority-select';
  ['Low', 'Medium', 'High'].forEach(p => {
    const option = createElement('option', '', p);
    option.value = p;
    if (p === task.priority) {
      option.selected = true;
    }
    prioritySelect.appendChild(option);
  });
  priorityField.appendChild(priorityLabel);
  priorityField.appendChild(prioritySelect);

  // Assignee
  const assigneeField = createElement('div', 'task-detail-field');
  const assigneeLabel = createElement('div', 'task-detail-label', 'Assignee');
  const assigneeSelect = createElement('select', 'form-select');
  assigneeSelect.id = 'task-assignee-select';
  const noneOption = createElement('option', '', 'Unassigned');
  noneOption.value = '';
  assigneeSelect.appendChild(noneOption);
  assigneeField.appendChild(assigneeLabel);
  assigneeField.appendChild(assigneeSelect);

  // Column
  const columnField = createElement('div', 'task-detail-field');
  const columnLabel = createElement('div', 'task-detail-label', 'Column');
  const columnValue = createElement('div', 'task-detail-value', escapeHtml(task.columnId));
  columnField.appendChild(columnLabel);
  columnField.appendChild(columnValue);

  // Created date
  const createdField = createElement('div', 'task-detail-field');
  const createdLabel = createElement('div', 'task-detail-label', 'Created');
  const createdValue = createElement('div', 'task-detail-value', formatDate(task.createdAt));
  createdField.appendChild(createdLabel);
  createdField.appendChild(createdValue);

  sidebar.appendChild(priorityField);
  sidebar.appendChild(assigneeField);
  sidebar.appendChild(columnField);
  sidebar.appendChild(createdField);

  container.appendChild(main);
  container.appendChild(sidebar);

  // Comments section
  const commentsSection = createElement('div', 'comments-section');
  const commentsHeader = createElement('div', 'comments-header', 'Comments');
  const commentsList = createElement('div', 'comments-list');
  commentsList.id = 'comments-list';

  // Comment form
  const commentForm = createElement('div', 'comment-form');
  const commentInput = createElement('textarea', ['form-textarea', 'comment-input']);
  commentInput.placeholder = 'Add a comment...';
  commentInput.id = 'comment-input';
  const commentBtn = createElement('button', ['btn', 'btn-primary'], 'Add Comment');
  commentBtn.addEventListener('click', handleAddComment);
  commentForm.appendChild(commentInput);
  commentForm.appendChild(commentBtn);

  commentsSection.appendChild(commentsHeader);
  commentsSection.appendChild(commentsList);
  commentsSection.appendChild(commentForm);

  body.appendChild(container);
  body.appendChild(commentsSection);
}

/**
 * Load users for assignee dropdown
 */
async function loadUsers() {
  try {
    const response = await getUsers();
    allUsers = response.users || [];

    const assigneeSelect = document.getElementById('task-assignee-select');
    if (assigneeSelect) {
      // Add user options
      allUsers.forEach(user => {
        const option = createElement('option', '', user.name || user.email);
        option.value = user.userId;
        if (user.userId === currentTask.assignee) {
          option.selected = true;
        }
        assigneeSelect.appendChild(option);
      });
    }
  } catch (error) {
    console.error('Failed to load users:', error);
  }
}

/**
 * Load and render comments
 */
async function loadComments() {
  const commentsList = document.getElementById('comments-list');
  if (!commentsList) return;

  try {
    const response = await getComments(currentTaskId);
    const comments = response.comments || [];

    clearElement(commentsList);

    if (comments.length === 0) {
      const emptyState = createElement('div', 'empty-state', '<p class="text-muted">No comments yet</p>');
      commentsList.appendChild(emptyState);
      return;
    }

    comments.forEach(comment => {
      const commentEl = renderComment(comment);
      commentsList.appendChild(commentEl);
    });
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  }
}

/**
 * Render a single comment
 * @param {Object} comment - Comment object
 * @returns {HTMLElement}
 */
function renderComment(comment) {
  const commentEl = createElement('div', 'comment');

  const header = createElement('div', 'comment-header');
  const author = createElement('span', 'comment-author', escapeHtml(comment.userName));
  const date = createElement('span', 'comment-date', formatDate(comment.createdAt));
  header.appendChild(author);
  header.appendChild(date);

  const body = createElement('div', 'comment-body', escapeHtml(comment.text));

  commentEl.appendChild(header);
  commentEl.appendChild(body);

  return commentEl;
}

/**
 * Handle save task
 */
async function handleSaveTask() {
  const title = document.getElementById('task-title-input').value.trim();
  const description = document.getElementById('task-description-input').value.trim();
  const priority = document.getElementById('task-priority-select').value;
  const assignee = document.getElementById('task-assignee-select').value;

  if (!title) {
    showToast('Title is required', 'error');
    return;
  }

  try {
    const response = await updateTask(currentTaskId, {
      title,
      description,
      priority,
      assignee
    });

    currentTask = response.task;

    // Get assignee name from the select element
    const assigneeSelect = document.getElementById('task-assignee-select');
    const assigneeName = assigneeSelect.selectedOptions[0]?.text || '';

    // Update the task card with assignee name
    updateTaskCard(currentTaskId, {
      ...response.task,
      assigneeName
    });

    showToast('Task updated successfully', 'success');
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  }
}

/**
 * Handle delete task
 */
async function handleDeleteTask() {
  if (!confirm('Are you sure you want to delete this task?')) {
    return;
  }

  try {
    await deleteTask(currentTaskId);
    removeTaskFromState(currentTaskId);
    removeTaskCard(currentTaskId);
    closeModal();
    showToast('Task deleted successfully', 'success');
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  }
}

/**
 * Handle add comment
 */
async function handleAddComment() {
  const input = document.getElementById('comment-input');
  const text = input.value.trim();

  if (!text) {
    showToast('Comment text is required', 'error');
    return;
  }

  try {
    await createComment(currentTaskId, text);
    input.value = '';
    await loadComments();
    showToast('Comment added successfully', 'success');
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  }
}
