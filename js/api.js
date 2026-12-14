
(function (RupeeFlow) {
    'use strict';

    const API_BASE_URL = 'http://127.0.0.1:8000';

    async function request(endpoint, options = {}) {
        try {
            const token = sessionStorage.getItem('access_token');

            const headers = {
                'Content-Type': 'application/json',
                ...options.headers
            };

            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }

            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                ...options,
                headers
            });

            const text = await response.text();

            let data = {};

            try {
                data = text ? JSON.parse(text) : {};
            } catch {
                data = { detail: text || 'Invalid server response.' };
            }

            if (!response.ok) {
                if (response.status === 401) {
                    sessionStorage.removeItem('access_token');
                    sessionStorage.removeItem('current_user');
                }

                throw new Error(data.detail || 'Something went wrong.');
            }

            return data;

        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    RupeeFlow.api = {
        request
    };

})(window.RupeeFlow = window.RupeeFlow || {});
