/**
 * Drag and Drop Component
 * Handles drag and drop functionality for task cards
 */

import { moveTask } from '../api/tasks-api.js';
import { handleApiError } from '../api/api-client.js';
import { showToast } from '../utils/dom-helpers.js';
import { getTaskDataFromCard } from './task-card.js';
import { updateTaskInState } from '../app.js';

let draggedElement = null;

/**
 * Initialize drag and drop on task cards
 * @param {Element} boardElement - Board container element
 */
export function initializeDragDrop(boardElement) {
  // Add drag listeners to all draggable task cards
  const cards = boardElement.querySelectorAll('.task-card.draggable');
  cards.forEach(card => {
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);
  });

  // Add drop listeners to columns
  const columns = boardElement.querySelectorAll('.column-body');
  columns.forEach(column => {
    column.addEventListener('dragover', handleDragOver);
    column.addEventListener('drop', handleDrop);
    column.addEventListener('dragleave', handleDragLeave);
  });
}

/**
 * Handle drag start event
 * @param {DragEvent} e - Drag event
 */
function handleDragStart(e) {
  draggedElement = e.currentTarget;
  draggedElement.classList.add('dragging');

  // Set drag data
  const taskData = getTaskDataFromCard(draggedElement);
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', JSON.stringify(taskData));
}

/**
 * Handle drag end event
 * @param {DragEvent} e - Drag event
 */
function handleDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  draggedElement = null;

  // Remove all drag-over classes
  document.querySelectorAll('.drag-over').forEach(el => {
    el.classList.remove('drag-over');
  });
}

/**
 * Handle drag over event (on drop zone)
 * @param {DragEvent} e - Drag event
 */
function handleDragOver(e) {
  if (e.preventDefault) {
    e.preventDefault();
  }

  e.dataTransfer.dropEffect = 'move';

  const column = e.currentTarget;
  column.closest('.kanban-column').classList.add('drag-over');

  return false;
}

/**
 * Handle drag leave event
 * @param {DragEvent} e - Drag event
 */
function handleDragLeave(e) {
  const column = e.currentTarget;
  column.closest('.kanban-column').classList.remove('drag-over');
}

/**
 * Handle drop event
 * @param {DragEvent} e - Drag event
 */
async function handleDrop(e) {
  if (e.stopPropagation) {
    e.stopPropagation();
  }

  e.preventDefault();

  const column = e.currentTarget;
  const kanbanColumn = column.closest('.kanban-column');
  kanbanColumn.classList.remove('drag-over');

  if (!draggedElement) {
    return false;
  }

  const draggedCard = draggedElement;

  // Get task data
  const taskData = JSON.parse(e.dataTransfer.getData('text/plain'));
  const newColumnId = kanbanColumn.dataset.columnId;

  // Don't do anything if dropped in same column
  // (In a full implementation, we'd handle reordering within the same column)
  if (taskData.columnId === newColumnId) {
    return false;
  }

  // Calculate new order (put at end of column)
  const cardsInColumn = column.querySelectorAll('.task-card');
  let maxOrder = 0;
  cardsInColumn.forEach(card => {
    const order = parseInt(card.dataset.order, 10);
    if (order > maxOrder) {
      maxOrder = order;
    }
  });
  const newOrder = maxOrder + 1000;

  try {
    // Move task via API
    await moveTask(taskData.taskId, newColumnId, newOrder);

    // Update local state
    updateTaskInState(taskData.taskId, taskData.columnId, newColumnId);

    // Update UI
    if (!draggedCard) {
      return false;
    }

    draggedCard.dataset.columnId = newColumnId;
    draggedCard.dataset.order = newOrder;
    column.appendChild(draggedCard);

    showToast('Task moved successfully', 'success');
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');

    // Revert UI change if API call failed
    // (Card is already in DOM at original position)
  }

  return false;
}

/**
 * Enable drag and drop on a single card
 * @param {Element} card - Task card element
 */
export function enableDragOnCard(card) {
  card.classList.add('draggable');
  card.draggable = true;
  card.addEventListener('dragstart', handleDragStart);
  card.addEventListener('dragend', handleDragEnd);
}

/**
 * Disable drag and drop on a single card
 * @param {Element} card - Task card element
 */
export function disableDragOnCard(card) {
  card.classList.remove('draggable');
  card.classList.add('no-drag');
  card.draggable = false;
  card.removeEventListener('dragstart', handleDragStart);
  card.removeEventListener('dragend', handleDragEnd);
}

/**
 * Cleanup drag and drop listeners
 * @param {Element} boardElement - Board container element
 */
export function cleanupDragDrop(boardElement) {
  const cards = boardElement.querySelectorAll('.task-card');
  cards.forEach(card => {
    card.removeEventListener('dragstart', handleDragStart);
    card.removeEventListener('dragend', handleDragEnd);
  });

  const columns = boardElement.querySelectorAll('.column-body');
  columns.forEach(column => {
    column.removeEventListener('dragover', handleDragOver);
    column.removeEventListener('drop', handleDrop);
    column.removeEventListener('dragleave', handleDragLeave);
  });
}
