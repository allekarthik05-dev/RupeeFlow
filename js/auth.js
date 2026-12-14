
/**
 * auth.js
 * Handles user signup, login, logout and authentication checks.
 */

(function () {
  'use strict';

  const API_BASE_URL = 'http://127.0.0.1:8000';

  // Save login information for the current browser tab.
  function saveSession(data) {
    sessionStorage.setItem('access_token', data.access_token);
    sessionStorage.setItem('current_user', JSON.stringify(data.user));
  }

  // Get the currently logged-in user.
  function getCurrentUser() {
    try {
      const user = sessionStorage.getItem('current_user');
      return user ? JSON.parse(user) : null;
    } catch (error) {
      console.error('Unable to read current user:', error);
      sessionStorage.removeItem('current_user');
      return null;
    }
  }
  // Check whether a login token exists.
  function isLoggedIn() {
    return Boolean(sessionStorage.getItem('access_token'));
  }

  // Register a new account.
  async function signup(fullName, email, password) {
    const response = await fetch(`${API_BASE_URL}/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        full_name: fullName,
        email: email,
        password: password
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || 'Signup failed.');
    }

    return data;
  }

  // Log in an existing user.
  async function login(email, password) {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: email,
        password: password
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || 'Login failed.');
    }

    saveSession(data);
    return data;
  }

  // Log out the current user.
  function logout() {
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('current_user');

    if (window.RupeeFlow?.state) {
      window.RupeeFlow.state.resetState();
    }

    window.location.href = 'js/login.html';
  }

  // Expose authentication functions to other frontend files.
  window.RupeeFlowAuth = {
    signup,
    login,
    logout,
    getCurrentUser,
    isLoggedIn
  };

})();
