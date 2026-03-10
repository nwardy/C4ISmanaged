/**
 * API Client
 * Base HTTP client with authentication and error handling
 */

import { getToken } from '../auth/token-manager.js';

// API base URL - will be set from config
let API_BASE_URL = '';

/**
 * Set API base URL
 * @param {string} url - API base URL
 */
export function setApiBaseUrl(url) {
  API_BASE_URL = url;
}

/**
 * Make HTTP request to API
 * @param {string} method - HTTP method
 * @param {string} endpoint - API endpoint (without base URL)
 * @param {Object} body - Request body (will be JSON stringified)
 * @returns {Promise<Object>} Response data
 */
export async function request(method, endpoint, body = null) {
  const url = `${API_BASE_URL}${endpoint}`;

  const headers = {
    'Content-Type': 'application/json'
  };

  // Add authorization header
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
    mode: 'cors'
  };

  if (body && method !== 'GET') {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, options);

    // Parse response
    let data = null;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    // Handle error responses
    if (!response.ok) {
      const error = new Error(data?.error || data?.message || `HTTP ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (error) {
    // Network error or parsing error
    if (!error.status) {
      console.error('Network error:', error);
      throw new Error('Network error. Please check your connection.');
    }

    // Rethrow API errors
    throw error;
  }
}

/**
 * GET request
 * @param {string} endpoint - API endpoint
 * @returns {Promise<Object>}
 */
export async function get(endpoint) {
  return request('GET', endpoint);
}

/**
 * POST request
 * @param {string} endpoint - API endpoint
 * @param {Object} body - Request body
 * @returns {Promise<Object>}
 */
export async function post(endpoint, body) {
  return request('POST', endpoint, body);
}

/**
 * PUT request
 * @param {string} endpoint - API endpoint
 * @param {Object} body - Request body
 * @returns {Promise<Object>}
 */
export async function put(endpoint, body) {
  return request('PUT', endpoint, body);
}

/**
 * DELETE request
 * @param {string} endpoint - API endpoint
 * @returns {Promise<Object>}
 */
export async function del(endpoint) {
  return request('DELETE', endpoint);
}

/**
 * Handle API error and show user-friendly message
 * @param {Error} error - Error object
 * @returns {string} User-friendly error message
 */
export function handleApiError(error) {
  console.error('API Error:', error);

  if (error.status === 401) {
    return 'You are not authorized. Please log in again.';
  }

  if (error.status === 403) {
    return error.message || 'You do not have permission to perform this action.';
  }

  if (error.status === 404) {
    return 'The requested resource was not found.';
  }

  if (error.status >= 500) {
    return 'Server error. Please try again later.';
  }

  return error.message || 'An unexpected error occurred.';
}
