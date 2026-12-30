import { create, isCancel, type AxiosInstance } from "axios";

import { Platform } from "react-native";
import { ApiError, toApiError } from "./api-error";
import {
  authorizeRequest,
  recoverRequest,
  sessionEnded,
  type ApiSession,
} from "./authentication";
import { logApiError, logApiRequest, logApiResponse } from "./logger";

const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"];
const privateIPv4 = /^(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+$/;

function configuredBaseUrl(): string | undefined {
  const url = process.env.EXPO_PUBLIC_API_URL?.trim();
  // Vercel proxies /api on the current domain. Bearer requests validate absolute URLs.
  if (Platform.OS === "web" && url === "/api") {
    return typeof window === "undefined" ? undefined : new URL(url, window.location.origin).href;
  }
  if (typeof __DEV__ === "undefined" || !__DEV__) return url || undefined;
  if (Platform.OS !== "web") return url || "http://10.0.2.2:3001/api";

  // A phone may need the computer's LAN IP. A local browser needs the
  // same hostname on both ports for its Strict refresh cookie.
  const webUrl = url || "http://127.0.0.1:3001/api";
  if (typeof window === "undefined" || !loopbackHosts.includes(window.location.hostname)) {
    return webUrl;
  }
  if (!webUrl.startsWith("http://") || !URL.canParse(webUrl)) return webUrl;
  const api = new URL(webUrl);
  if (!loopbackHosts.includes(api.hostname) && !privateIPv4.test(api.hostname)) return webUrl;
  api.hostname = window.location.hostname;
  return api.href;
}

export function createApiClient(
  baseURL: string | undefined,
  getSession?: () => ApiSession | undefined,
): AxiosInstance {
  const client = create({
    baseURL: baseURL?.replace(/\/+$/, ""),
    timeout: 15_000,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
  });

  client.interceptors.request.use(async (config) => {
    if (!config.baseURL) {
      throw new ApiError(
        "Set EXPO_PUBLIC_API_URL to the API base URL before connecting.",
        0,
        "configuration",
      );
    }
    if (getSession) await authorizeRequest(client, config, getSession);
    logApiRequest(client, config);
    return config;
  });
  client.interceptors.response.use(
    (response) => {
      if (typeof __DEV__ !== "undefined" && __DEV__) logApiResponse(response);
      const attempt = response.config._sessionAttempt;
      if (
        attempt &&
        (getSession?.() !== attempt.owner ||
          !attempt.owner.isAuthorizationCurrent(attempt.grant))
      )
        throw sessionEnded();
      return response;
    },
    async (error) => {
      if (typeof __DEV__ !== "undefined" && __DEV__) logApiError(error);
      try {
        if (getSession) {
          const response = await recoverRequest(error, client, getSession);
          if (response) return response;
        }
      } catch (recoveryError) {
        throw isCancel(recoveryError)
          ? recoveryError
          : toApiError(recoveryError);
      }
      throw isCancel(error) ? error : toApiError(error);
    },
  );

  return client;
}

let activeSession: ApiSession | undefined;

// Connect the app session and release it only if it is still the active owner.
export function bindApiSession(session: ApiSession) {
  activeSession = session;
  return () => {
    if (activeSession === session) activeSession = undefined;
  };
}

export const publicApiClient = createApiClient(configuredBaseUrl());
export const apiClient = createApiClient(
  configuredBaseUrl(),
  () => activeSession,
);
