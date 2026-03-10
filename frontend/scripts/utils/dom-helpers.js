/**
 * DOM Helper Utilities
 * Simple helpers for DOM manipulation
 */

/**
 * Query selector helper
 * @param {string} selector - CSS selector
 * @param {Element} context - Context element (default: document)
 * @returns {Element|null}
 */
export function $(selector, context = document) {
  return context.querySelector(selector);
}

/**
 * Query selector all helper
 * @param {string} selector - CSS selector
 * @param {Element} context - Context element (default: document)
 * @returns {NodeList}
 */
export function $$(selector, context = document) {
  return context.querySelectorAll(selector);
}

/**
 * Show an element
 * @param {Element} element - Element to show
 */
export function show(element) {
  if (element) {
    element.classList.remove('hidden');
  }
}

/**
 * Hide an element
 * @param {Element} element - Element to hide
 */
export function hide(element) {
  if (element) {
    element.classList.add('hidden');
  }
}

/**
 * Toggle element visibility
 * @param {Element} element - Element to toggle
 */
export function toggle(element) {
  if (element) {
    element.classList.toggle('hidden');
  }
}

/**
 * Create an element with classes and content
 * @param {string} tag - HTML tag name
 * @param {string|string[]} classes - CSS class or array of classes
 * @param {string} content - Inner HTML content
 * @returns {Element}
 */
export function createElement(tag, classes = '', content = '') {
  const element = document.createElement(tag);

  if (classes) {
    const classList = Array.isArray(classes) ? classes : [classes];
    element.classList.add(...classList.filter(c => c));
  }

  if (content) {
    element.innerHTML = content;
  }

  return element;
}

/**
 * Clear all children from an element
 * @param {Element} element - Element to clear
 */
export function clearElement(element) {
  if (element) {
    element.innerHTML = '';
  }
}

/**
 * Add event listener with cleanup
 * @param {Element} element - Element to attach listener to
 * @param {string} event - Event name
 * @param {Function} handler - Event handler
 * @returns {Function} Cleanup function
 */
export function on(element, event, handler) {
  if (element) {
    element.addEventListener(event, handler);
    return () => element.removeEventListener(event, handler);
  }
  return () => {};
}

/**
 * Escape HTML to prevent XSS
 * @param {string} str - String to escape
 * @returns {string}
 */
export function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Format date to readable string
 * @param {string} isoString - ISO date string
 * @returns {string}
 */
export function formatDate(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const diff = now - date;

  // Less than 1 minute
  if (diff < 60000) {
    return 'just now';
  }

  // Less than 1 hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  }

  // Less than 1 day
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  }

  // Less than 1 week
  if (diff < 604800000) {
    const days = Math.floor(diff / 86400000);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }

  // Format as date
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Format date/time to readable string
 * @param {string} isoString - ISO date string
 * @returns {string}
 */
export function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

/**
 * Show a toast message
 * @param {string} message - Message to display
 * @param {string} type - Type of message (success, error, info)
 */
export function showToast(message, type = 'info') {
  const toast = createElement('div', ['message', `message-${type}`], escapeHtml(message));
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 5000);
}

/**
 * Show loading overlay
 * @returns {Element} Loading overlay element
 */
export function showLoading() {
  const overlay = createElement('div', 'loading-overlay', '<div class="spinner"></div>');
  document.body.appendChild(overlay);
  return overlay;
}

/**
 * Hide loading overlay
 * @param {Element} overlay - Loading overlay element
 */
export function hideLoading(overlay) {
  if (overlay && overlay.parentNode) {
    overlay.remove();
  }
}
