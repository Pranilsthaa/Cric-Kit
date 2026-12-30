import type { AxiosInstance } from 'axios';
import { Platform } from 'react-native';

import { ApiError } from '@/lib/api/api-error';
import { apiClient, publicApiClient } from '@/lib/api/client';
import type {
  AuthTokensResponse,
  LoginInput,
  ProfileResponse,
  RefreshInput,
  RegisterInput,
} from './types';

export function createAuthApi(client: AxiosInstance, protectedClient: AxiosInstance = client) {
  const web = Platform.OS === 'web';

  // Only session endpoints may set or rotate the browser's refresh cookie.
  function post<T>(path: string, body: object) {
    const send = () => client.post<T>(path, body, web ? {
      withCredentials: true,
      headers: { 'X-Dream-Team-Client': 'web' },
    } : undefined);
    // Serialize cookie changes across tabs as well as within each controller.
    if (web && typeof navigator !== 'undefined' && navigator.locks) {
      return navigator.locks.request('dream-team:auth', send);
    }
    return send();
  }

  async function signIn(path: string, body: object): Promise<AuthTokensResponse> {
    const { data } = await post<AuthTokensResponse>(path, body);
    if (!data?.user?.id || !data.accessToken || !Number.isFinite(data.expiresIn) || data.expiresIn <= 0) {
      throw new ApiError('Invalid sign-in response. Please try again.', 0, 'unexpected');
    }
    if (!web) return data;
    // Keep only the access grant, even if a legacy backend includes extra fields.
    const { user, tokenType, accessToken, expiresIn } = data;
    return { user, tokenType, accessToken, expiresIn };
  }

  function refreshBody(input: RefreshInput | null) {
    if (web) return {};
    if (!input?.refreshToken) throw new Error('Missing native refresh credential.');
    return { refreshToken: input.refreshToken };
  }

  return {
    register({ username, email, password }: RegisterInput) {
      return signIn('/auth/register', {
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
      });
    },

    google(idToken: string) {
      return signIn('/auth/google', { idToken });
    },

    async linkGoogle(idToken: string): Promise<void> {
      await protectedClient.post('/auth/google/link', { idToken });
    },

    login({ email, password }: LoginInput) {
      return signIn('/auth/login', { email: email.trim().toLowerCase(), password });
    },

    refresh(input: RefreshInput | null) {
      return signIn('/auth/refresh', refreshBody(input));
    },

    async logout(input: RefreshInput | null): Promise<void> {
      await post<void>('/auth/logout', refreshBody(input));
    },

    async me(signal?: AbortSignal): Promise<ProfileResponse> {
      const { data } = await protectedClient.get<ProfileResponse>('/auth/me', { signal });
      return data;
    },
  };
}

export const authApi = createAuthApi(publicApiClient, apiClient);
