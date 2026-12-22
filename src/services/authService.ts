import { CLIENT_API } from '../config/api';

export async function loginClient(email: string,password: string) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 10000);

  try {
    const response = await fetch(`${CLIENT_API}/login`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
      }),
      signal: controller.signal,
    });

    if (response.status === 401) {
      throw new Error('Invalid email or password');
    }

    if (!response.ok) {
      throw new Error(`Login failed (${response.status})`);
    }

    const result = await response.json();

    if (result.success !== true) {
      throw new Error('Login failed');
    }

    return result;

  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Server response timeout');
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}

export async function checkClientAuth() {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 10000);

  try {
    const response = await fetch(`${CLIENT_API}/auth`, {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      return false;
    }

    if (!response.ok) {
      throw new Error('Session check failed');
    }

    const result = await response.json();

    return result.success === true;

  } finally {
    clearTimeout(timeout);
  }
}

export async function logoutClient() {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 10000);

  try {
    const response = await fetch(`${CLIENT_API}/logout`, {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error('Logout failed');
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error('Logout failed');
    }

    return result;

  } finally {
    clearTimeout(timeout);
  }
}

export type RegisterData = {
  name: string;
  email: string;
  mobile: string;
  password: string;
  termsAccepted: boolean;
  termsVersion: string;
};

export async function registerClient(data: RegisterData) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 15000);

  try {
    const response = await fetch(
      `${CLIENT_API}/register`,
      {
        method: 'POST',

        credentials: 'include',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(data),

        signal: controller.signal,
      }
    );

    const result = await response.json();

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message || 'Registration failed'
      );
    }

    return result;

  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Server response timeout');
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}

export type ClientTerms = {
  content: string;
  version: string;
};

export async function getClientTerms(
  signal?: AbortSignal
): Promise<ClientTerms> {
  const response = await fetch(
    `${CLIENT_API}/terms`,
    {
      method: 'GET',
      credentials: 'include',
      signal,
    }
  );

  const result = await response.json();

  if (
    !response.ok ||
    result.success !== true ||
    !result.data?.content ||
    !result.data?.version
  ) {
    throw new Error(
      result.message || 'Terms are unavailable'
    );
  }

  return result.data;
}