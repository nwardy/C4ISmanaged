/**
 * Authentication Module
 * Uses Amazon Cognito Identity SDK for browser compatibility
 */

import {
  setTokens,
  getAccessToken,
  clearTokens,
  isAuthenticated as checkAuth,
  getToken
} from './token-manager.js';

// Cognito configuration
let userPool = null;
let cognitoUser = null;

/**
 * Initialize Cognito User Pool
 */
export function initializeCognito(config) {
  const poolData = {
    UserPoolId: config.userPoolId,
    ClientId: config.clientId
  };
  userPool = new AmazonCognitoIdentity.CognitoUserPool(poolData);
}

/**
 * Login with username and password
 */
export async function login(username, password) {
  return new Promise((resolve, reject) => {
    const authenticationData = {
      Username: username,
      Password: password
    };

    const authenticationDetails = new AmazonCognitoIdentity.AuthenticationDetails(authenticationData);

    const userData = {
      Username: username,
      Pool: userPool
    };

    cognitoUser = new AmazonCognitoIdentity.CognitoUser(userData);

    cognitoUser.authenticateUser(authenticationDetails, {
      onSuccess: (result) => {
        const idToken = result.getIdToken().getJwtToken();
        const accessToken = result.getAccessToken().getJwtToken();
        const refreshToken = result.getRefreshToken().getToken();

        setTokens(idToken, accessToken, refreshToken);
        resolve({ success: true });
      },
      onFailure: (err) => {
        reject(new Error(err.message || 'Authentication failed'));
      }
    });
  });
}

/**
 * Get current user
 */
export async function getCurrentUser() {
  const currentUser = userPool.getCurrentUser();

  if (!currentUser) {
    throw new Error('No current user');
  }

  return new Promise((resolve, reject) => {
    currentUser.getSession((err, session) => {
      if (err) {
        reject(err);
        return;
      }

      if (!session.isValid()) {
        reject(new Error('Session is invalid'));
        return;
      }

      currentUser.getUserAttributes((err, attributes) => {
        if (err) {
          reject(err);
          return;
        }

        const userAttributes = {};
        attributes.forEach(attr => {
          userAttributes[attr.Name] = attr.Value;
        });

        resolve({
          username: currentUser.getUsername(),
          attributes: userAttributes
        });
      });
    });
  });
}

/**
 * Logout
 */
export function logout() {
  const currentUser = userPool.getCurrentUser();
  if (currentUser) {
    currentUser.signOut();
  }
  clearTokens();
  window.location.href = '/pages/index.html';
}

/**
 * Check if authenticated
 */
export function isAuthenticated() {
  return checkAuth();
}

/**
 * Require authentication
 */
export function requireAuth() {
  if (!isAuthenticated()) {
    window.location.href = '/pages/index.html';
  }
}

/**
 * Load configuration
 */
export async function loadConfig() {
  try {
    // Try to read from embedded script tag first
    const configScript = document.getElementById('app-config');
    if (configScript) {
      return JSON.parse(configScript.textContent);
    }

    // Fallback to fetching config.json
    const response = await fetch('/config.json');
    if (!response.ok) {
      throw new Error('Failed to load configuration');
    }
    return await response.json();
  } catch (error) {
    console.error('Error loading config:', error);
    // Return default config as last resort
    return {
      region: 'us-east-2',
      userPoolId: 'us-east-2_ohtLG3aNM',
      clientId: '643j5jnllcfh4nr8hlljah3k6u',
      apiUrl: 'https://5e0fpjn4lh.execute-api.us-east-2.amazonaws.com/dev'
    };
  }
}
