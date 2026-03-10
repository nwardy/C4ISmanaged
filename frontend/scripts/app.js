/**
 * Main Application Entry Point
 * Initializes the application and handles routing
 */

import { initializeCognito, isAuthenticated, requireAuth, loadConfig, login, logout } from './auth/auth.js';
import { setApiBaseUrl } from './api/api-client.js';
import { $, $$, createElement, clearElement, showLoading, hideLoading, showToast, formatDate, formatDateTime } from './utils/dom-helpers.js';
import { isAdmin, canMoveTask } from './utils/permissions.js';
import { getBoards, getBoard, createBoard, deleteBoard } from './api/boards-api.js';
import { createTask } from './api/tasks-api.js';
import { getUsers } from './api/users-api.js';
import { handleApiError } from './api/api-client.js';
import { createTaskCard } from './components/task-card.js';
import { initializeDragDrop } from './components/drag-drop.js';
import { openModal } from './components/modal.js';

// Global state
let appConfig = null;
let currentBoard = null;
let usersById = null;

/**
 * Update task position in local state
 * @param {string} taskId - Task ID
 * @param {string} oldColumnId - Previous column ID
 * @param {string} newColumnId - New column ID
 */
export function updateTaskInState(taskId, oldColumnId, newColumnId) {
  if (!currentBoard || !currentBoard.tasksByColumn) {
    return;
  }

  // Find and remove task from old column (fallback to search all columns)
  let sourceColumnId = oldColumnId;
  let sourceTasks = currentBoard.tasksByColumn[sourceColumnId] || [];
  let taskIndex = sourceTasks.findIndex(t => t.taskId === taskId);

  if (taskIndex === -1) {
    for (const columnId in currentBoard.tasksByColumn) {
      const tasks = currentBoard.tasksByColumn[columnId];
      const index = tasks.findIndex(t => t.taskId === taskId);
      if (index !== -1) {
        sourceColumnId = columnId;
        sourceTasks = tasks;
        taskIndex = index;
        break;
      }
    }
  }

  if (taskIndex === -1) {
    console.warn(`Task ${taskId} not found in local state`);
    return;
  }

  const [movedTask] = sourceTasks.splice(taskIndex, 1);

  // Add task to new column
  if (!currentBoard.tasksByColumn[newColumnId]) {
    currentBoard.tasksByColumn[newColumnId] = [];
  }

  // Update task's columnId
  movedTask.columnId = newColumnId;

  currentBoard.tasksByColumn[newColumnId].push(movedTask);

  // Update column counts in UI
  updateColumnCounts();
}

/**
 * Remove task from local state
 * @param {string} taskId - Task ID
 */
export function removeTaskFromState(taskId) {
  if (!currentBoard || !currentBoard.tasksByColumn) {
    return;
  }

  // Find and remove task from its column
  let found = false;
  for (const columnId in currentBoard.tasksByColumn) {
    const tasks = currentBoard.tasksByColumn[columnId];
    const taskIndex = tasks.findIndex(t => t.taskId === taskId);

    if (taskIndex !== -1) {
      tasks.splice(taskIndex, 1);
      found = true;
      break;
    }
  }

  if (!found) {
    console.warn(`Task ${taskId} not found in any column`);
    return;
  }

  // Update column counts in UI
  updateColumnCounts();
}

/**
 * Update column task counts in the UI
 */
function updateColumnCounts() {
  if (!currentBoard || !currentBoard.tasksByColumn) {
    return;
  }

  Object.keys(currentBoard.tasksByColumn).forEach(columnId => {
    const count = currentBoard.tasksByColumn[columnId].length;
    const columnEl = document.querySelector(`[data-column-id="${columnId}"] .column-count`);
    if (columnEl) {
      columnEl.textContent = count;
    }
  });
}

/**
 * Wait for Cognito SDK to load
 */
function waitForCognitoSDK() {
  return new Promise((resolve) => {
    if (typeof AmazonCognitoIdentity !== 'undefined') {
      resolve();
      return;
    }

    const checkInterval = setInterval(() => {
      if (typeof AmazonCognitoIdentity !== 'undefined') {
        clearInterval(checkInterval);
        resolve();
      }
    }, 50);

    // Timeout after 10 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      if (typeof AmazonCognitoIdentity === 'undefined') {
        console.error('Cognito SDK failed to load');
      }
      resolve();
    }, 10000);
  });
}

/**
 * Initialize application
 */
async function init() {
  const loading = showLoading();

  try {
    // Wait for Cognito SDK to load
    await waitForCognitoSDK();

    // Load configuration
    appConfig = await loadConfig();
    setApiBaseUrl(appConfig.apiUrl);
    initializeCognito({
      region: appConfig.region,
      userPoolId: appConfig.userPoolId,
      clientId: appConfig.clientId
    });

    // Determine which page we're on
    const path = window.location.pathname;

    if (path.includes('board.html')) {
      await initBoardPage();
    } else {
      await initIndexPage();
    }
  } catch (error) {
    console.error('Initialization error:', error);
    showToast('Failed to initialize application', 'error');
  } finally {
    hideLoading(loading);
  }
}

/**
 * Initialize index page (board list)
 */
async function initIndexPage() {
  // Check if authenticated
  if (!isAuthenticated()) {
    showLoginForm();
    return;
  }

  // Show board list
  showBoardList();
}

/**
 * Show login form
 */
function showLoginForm() {
  const loginForm = $('#login-form');
  const boardsView = $('#boards-view');

  if (loginForm) {
    loginForm.classList.remove('hidden');
    loginForm.addEventListener('submit', handleLogin);
  }

  if (boardsView) {
    boardsView.classList.add('hidden');
  }
}

/**
 * Handle login form submission
 */
async function handleLogin(e) {
  e.preventDefault();

  const username = $('#username-input').value.trim();
  const password = $('#password-input').value;
  const errorEl = $('#login-error');

  if (!username || !password) {
    errorEl.textContent = 'Please enter username and password';
    errorEl.classList.remove('hidden');
    return;
  }

  const submitBtn = $('#login-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Logging in...';

  try {
    await login(username, password);
    showToast('Login successful!', 'success');
    window.location.reload();
  } catch (error) {
    errorEl.textContent = error.message || 'Login failed. Please check your credentials.';
    errorEl.classList.remove('hidden');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Log In';
  }
}

/**
 * Show board list
 */
async function showBoardList() {
  requireAuth();

  const loginForm = $('#login-form');
  const boardsView = $('#boards-view');

  if (loginForm) {
    loginForm.classList.add('hidden');
  }

  if (boardsView) {
    boardsView.classList.remove('hidden');
  }

  // Setup UI based on permissions
  const createBoardBtn = $('#create-board-btn');
  const logoutBtn = $('#logout-btn');

  if (createBoardBtn) {
    console.log('Found create board button element:', createBoardBtn);

    // Remove any existing listeners first to prevent duplicates
    createBoardBtn.replaceWith(createBoardBtn.cloneNode(true));
    const freshBtn = $('#create-board-btn');

    console.log('Fresh button after clone:', freshBtn);

    if (isAdmin()) {
      console.log('User is admin, showing create board button');
      freshBtn.classList.remove('hidden');
      console.log('Button visibility classes:', freshBtn.className);
      console.log('Button is visible:', !freshBtn.classList.contains('hidden'));

      // Test if ANY click events work
      freshBtn.addEventListener('mousedown', () => {
        console.log('MOUSEDOWN event detected on button');
      });

      freshBtn.addEventListener('mouseup', () => {
        console.log('MOUSEUP event detected on button');
      });

      freshBtn.addEventListener('click', (e) => {
        console.log('=== CREATE BOARD BUTTON CLICKED ===');
        console.log('Event:', e);
        console.log('Target:', e.target);
        console.log('Current target:', e.currentTarget);
        console.log('Button disabled?', freshBtn.disabled);
        console.log('Button pointer-events:', window.getComputedStyle(freshBtn).pointerEvents);

        try {
          handleCreateBoard();
          console.log('handleCreateBoard() executed successfully');
        } catch (error) {
          console.error('Error calling handleCreateBoard():', error);
        }
      });

      console.log('Event listener attached to button');
      console.log('Testing button reference:', freshBtn === document.getElementById('create-board-btn'));
    } else {
      console.log('User is not admin, hiding create board button');
      freshBtn.classList.add('hidden');
    }
  } else {
    console.error('Create board button element NOT FOUND!');
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }

  // Load boards
  await loadBoards();
}

/**
 * Load and display boards
 */
async function loadBoards() {
  const boardsList = $('#boards-list');
  if (!boardsList) return;

  const loading = showLoading();

  try {
    const response = await getBoards();
    const boards = response.boards || [];

    clearElement(boardsList);

    if (boards.length === 0) {
      const emptyState = createElement('div', 'empty-state');
      emptyState.innerHTML = `
        <div class="empty-state-icon">📋</div>
        <h3 class="empty-state-title">No boards yet</h3>
        <p class="empty-state-description">Create your first board to get started</p>
      `;
      boardsList.appendChild(emptyState);
      return;
    }

    boards.forEach(board => {
      const card = createBoardCard(board);
      boardsList.appendChild(card);
    });
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  } finally {
    hideLoading(loading);
  }
}

/**
 * Create board card element
 */
function createBoardCard(board) {
  const card = createElement('div', 'board-card');
  card.addEventListener('click', () => {
    window.location.href = `/pages/board.html?id=${board.boardId}`;
  });

  const header = createElement('div', 'board-card-header');
  const title = createElement('h3', 'board-card-title', board.name);
  const description = createElement('p', 'board-card-description', board.description || 'No description');
  header.appendChild(title);
  header.appendChild(description);

  const meta = createElement('div', 'board-card-meta');
  const lastUpdatedAt = board.updatedAt || board.createdAt;
  const date = createElement('div', 'board-card-date', `Last updated: ${formatDateTime(lastUpdatedAt)}`);
  meta.appendChild(date);

  card.appendChild(header);
  card.appendChild(meta);

  return card;
}

/**
 * Handle create board
 */
async function handleCreateBoard() {
  console.log('handleCreateBoard called');
  openCreateBoardModal();
}

/**
 * Open create board modal
 */
function openCreateBoardModal() {
  console.log('openCreateBoardModal called');
  const existing = document.querySelector('.modal-backdrop');
  if (existing) {
    console.log('Removing existing modal');
    existing.remove();
  }

  const backdrop = createElement('div', 'modal-backdrop');
  const modal = createElement('div', 'modal');

  const header = createElement('div', 'modal-header');
  const title = createElement('h2', 'modal-title', 'Create Board');
  const closeBtn = createElement('button', 'modal-close', '&times;');
  closeBtn.addEventListener('click', () => backdrop.remove());
  header.appendChild(title);
  header.appendChild(closeBtn);

  const body = createElement('div', 'modal-body');
  const form = createElement('form');

  const nameGroup = createElement('div', 'form-group');
  const nameLabel = createElement('label', 'form-label', 'Board Name');
  nameLabel.setAttribute('for', 'board-name-input');
  const nameInput = createElement('input', 'form-input');
  nameInput.id = 'board-name-input';
  nameInput.type = 'text';
  nameInput.placeholder = 'Enter board name';
  nameInput.required = true;
  nameGroup.appendChild(nameLabel);
  nameGroup.appendChild(nameInput);

  const descGroup = createElement('div', 'form-group');
  const descLabel = createElement('label', 'form-label', 'Description (optional)');
  descLabel.setAttribute('for', 'board-desc-input');
  const descInput = createElement('textarea', 'form-textarea');
  descInput.id = 'board-desc-input';
  descInput.placeholder = 'Add a short description';
  descGroup.appendChild(descLabel);
  descGroup.appendChild(descInput);

  const errorEl = createElement('div', ['form-error', 'hidden']);
  errorEl.id = 'board-create-error';

  form.appendChild(nameGroup);
  form.appendChild(descGroup);
  form.appendChild(errorEl);

  const footer = createElement('div', 'modal-footer');
  const cancelBtn = createElement('button', ['btn', 'btn-secondary'], 'Cancel');
  cancelBtn.type = 'button';
  cancelBtn.addEventListener('click', () => backdrop.remove());

  const createBtn = createElement('button', ['btn', 'btn-primary'], 'Create Board');
  createBtn.type = 'submit';

  footer.appendChild(cancelBtn);
  footer.appendChild(createBtn);

  form.appendChild(footer);
  body.appendChild(form);

  modal.appendChild(header);
  modal.appendChild(body);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    const description = descInput.value.trim();

    if (!name) {
      errorEl.textContent = 'Board name is required';
      errorEl.classList.remove('hidden');
      return;
    }

    errorEl.classList.add('hidden');
    createBtn.disabled = true;
    createBtn.textContent = 'Creating...';

    const loading = showLoading();
    try {
      await createBoard(name, description || '');
      showToast('Board created successfully', 'success');
      backdrop.remove();
      await loadBoards();
    } catch (error) {
      const message = handleApiError(error);
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    } finally {
      hideLoading(loading);
      createBtn.disabled = false;
      createBtn.textContent = 'Create Board';
    }
  });

  nameInput.focus();
}

/**
 * Initialize board page (Kanban view)
 */
async function initBoardPage() {
  requireAuth();

  // Get board ID from URL
  const urlParams = new URLSearchParams(window.location.search);
  const boardId = urlParams.get('id');

  if (!boardId) {
    showToast('No board ID provided', 'error');
    setTimeout(() => {
      window.location.href = '/pages/index.html';
    }, 2000);
    return;
  }

  // Setup logout button
  const logoutBtn = $('#logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }

  // Setup back button
  const backBtn = $('#back-btn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.location.href = '/pages/index.html';
    });
  }

  // Setup delete button (admin only)
  const deleteBtn = $('#delete-board-btn');
  if (deleteBtn) {
    if (isAdmin()) {
      deleteBtn.classList.remove('hidden');
      deleteBtn.addEventListener('click', handleDeleteBoard);
    } else {
      deleteBtn.classList.add('hidden');
    }
  }

  // Load board
  await loadBoard(boardId);
}

/**
 * Load and display board with tasks
 */
async function loadBoard(boardId) {
  const loading = showLoading();

  try {
    await ensureUsersLoaded();
    const response = await getBoard(boardId);
    currentBoard = response.board;

    // Update page title
    const titleEl = $('#board-title');
    if (titleEl) {
      titleEl.textContent = currentBoard.name;
    }

    const descEl = $('#board-description');
    if (descEl) {
      descEl.textContent = currentBoard.description || '';
    }

    const deleteBtn = $('#delete-board-btn');
    if (deleteBtn) {
      deleteBtn.dataset.boardName = currentBoard.name || 'this board';
    }

    // Render Kanban board
    renderKanbanBoard();

    // Initialize drag and drop if user has permission
    if (canMoveTask()) {
      const boardEl = $('#kanban-board');
      if (boardEl) {
        initializeDragDrop(boardEl);
      }
    }
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  } finally {
    hideLoading(loading);
  }
}

/**
 * Handle delete board (admin only)
 */
async function handleDeleteBoard() {
  if (!currentBoard || !currentBoard.boardId) {
    showToast('Board not loaded', 'error');
    return;
  }

  const boardName = currentBoard.name || 'this board';
  const confirmationText = `delete ${boardName}`;
  const input = prompt(`Type "${confirmationText}" to delete this board:`);

  if (input !== confirmationText) {
    showToast('Delete cancelled', 'info');
    return;
  }

  const loading = showLoading();
  try {
    await deleteBoard(currentBoard.boardId);
    showToast('Board deleted', 'success');
    window.location.href = '/pages/index.html';
  } catch (error) {
    const message = handleApiError(error);
    showToast(message, 'error');
  } finally {
    hideLoading(loading);
  }
}

/**
 * Render Kanban board with columns and tasks
 */
function renderKanbanBoard() {
  const boardEl = $('#kanban-board');
  if (!boardEl) return;

  clearElement(boardEl);

  const columns = currentBoard.columns || [];
  const tasksByColumn = currentBoard.tasksByColumn || {};

  columns.forEach(columnName => {
    const column = createColumn(columnName, tasksByColumn[columnName] || []);
    boardEl.appendChild(column);
  });
}

/**
 * Get assignee display label for task cards
 * @param {Object} task - Task data
 * @returns {string}
 */
function getAssigneeLabel(task) {
  if (!task || !task.assignee) {
    return '';
  }

  if (!usersById) {
    return task.assignee;
  }

  const user = usersById.get(task.assignee);
  return user?.name || user?.email || task.assignee;
}

/**
 * Create column element
 */
function createColumn(columnName, tasks) {
  const column = createElement('div', 'kanban-column');
  column.dataset.columnId = columnName;

  // Column header
  const header = createElement('div', 'column-header');
  const title = createElement('div', 'column-title');
  title.innerHTML = `${columnName} <span class="column-count">${tasks.length}</span>`;
  header.appendChild(title);

  // Column body
  const body = createElement('div', 'column-body');

  tasks.forEach(task => {
    const card = createTaskCard(task, canMoveTask(), getAssigneeLabel(task));
    card.addEventListener('click', () => {
      openModal(task.taskId, task);
    });
    body.appendChild(card);
  });

  // Add task button
  const addBtn = createElement('button', 'add-task-btn', '+ Add task');
  addBtn.addEventListener('click', () => handleAddTask(columnName));

  column.appendChild(header);
  column.appendChild(body);
  column.appendChild(addBtn);

  return column;
}

/**
 * Load users for assignee labels (best-effort)
 */
async function ensureUsersLoaded() {
  if (usersById) {
    return;
  }

  try {
    const response = await getUsers();
    const users = response.users || [];
    usersById = new Map(users.map(user => [user.userId, user]));
  } catch (error) {
    console.warn('Failed to load users for assignee labels:', error);
    usersById = null;
  }
}

/**
 * Handle add task
 */
async function handleAddTask(columnId) {
  openAddTaskModal(columnId);
}

/**
 * Open add task modal
 */
function openAddTaskModal(columnId) {
  const existing = document.querySelector('.modal-backdrop');
  if (existing) {
    existing.remove();
  }

  const backdrop = createElement('div', 'modal-backdrop');
  const modal = createElement('div', 'modal');

  const header = createElement('div', 'modal-header');
  const title = createElement('h2', 'modal-title', 'Add Task');
  const closeBtn = createElement('button', 'modal-close', '&times;');
  closeBtn.addEventListener('click', () => backdrop.remove());
  header.appendChild(title);
  header.appendChild(closeBtn);

  const body = createElement('div', 'modal-body');
  const form = createElement('form');

  const titleGroup = createElement('div', 'form-group');
  const titleLabel = createElement('label', 'form-label', 'Task Title');
  titleLabel.setAttribute('for', 'task-title-input');
  const titleInput = createElement('input', 'form-input');
  titleInput.id = 'task-title-input';
  titleInput.type = 'text';
  titleInput.placeholder = 'Enter task title';
  titleInput.required = true;
  titleGroup.appendChild(titleLabel);
  titleGroup.appendChild(titleInput);

  const descGroup = createElement('div', 'form-group');
  const descLabel = createElement('label', 'form-label', 'Description (optional)');
  descLabel.setAttribute('for', 'task-desc-input');
  const descInput = createElement('textarea', 'form-textarea');
  descInput.id = 'task-desc-input';
  descInput.placeholder = 'Add a description';
  descGroup.appendChild(descLabel);
  descGroup.appendChild(descInput);

  const priorityGroup = createElement('div', 'form-group');
  const priorityLabel = createElement('label', 'form-label', 'Priority');
  priorityLabel.setAttribute('for', 'task-priority-input');
  const prioritySelect = createElement('select', 'form-select');
  prioritySelect.id = 'task-priority-input';
  ['Low', 'Medium', 'High'].forEach(p => {
    const option = createElement('option', '', p);
    option.value = p;
    if (p === 'Medium') {
      option.selected = true;
    }
    prioritySelect.appendChild(option);
  });
  priorityGroup.appendChild(priorityLabel);
  priorityGroup.appendChild(prioritySelect);

  const errorEl = createElement('div', ['form-error', 'hidden']);
  errorEl.id = 'task-create-error';

  form.appendChild(titleGroup);
  form.appendChild(descGroup);
  form.appendChild(priorityGroup);
  form.appendChild(errorEl);

  const footer = createElement('div', 'modal-footer');
  const cancelBtn = createElement('button', ['btn', 'btn-secondary'], 'Cancel');
  cancelBtn.type = 'button';
  cancelBtn.addEventListener('click', () => backdrop.remove());

  const createBtn = createElement('button', ['btn', 'btn-primary'], 'Add Task');
  createBtn.type = 'submit';

  footer.appendChild(cancelBtn);
  footer.appendChild(createBtn);

  form.appendChild(footer);
  body.appendChild(form);

  modal.appendChild(header);
  modal.appendChild(body);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const taskTitle = titleInput.value.trim();
    const description = descInput.value.trim();
    const priority = prioritySelect.value;

    if (!taskTitle) {
      errorEl.textContent = 'Task title is required';
      errorEl.classList.remove('hidden');
      return;
    }

    errorEl.classList.add('hidden');
    createBtn.disabled = true;
    createBtn.textContent = 'Creating...';

    const loading = showLoading();
    try {
      await createTask(currentBoard.boardId, columnId, {
        title: taskTitle,
        description: description || '',
        priority
      });
      showToast('Task created successfully', 'success');
      backdrop.remove();
      await loadBoard(currentBoard.boardId);
    } catch (error) {
      const message = handleApiError(error);
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    } finally {
      hideLoading(loading);
      createBtn.disabled = false;
      createBtn.textContent = 'Add Task';
    }
  });

  titleInput.focus();
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
