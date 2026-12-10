// Amazon Cognito'ya kutuphanesiz, dogrudan HTTPS cagrilari (USER_PASSWORD_AUTH akisi)
import { AWS_REGION, COGNITO_CLIENT_ID } from '../config';
import { ApiError, type AuthApi, type Session } from '../types';

const ENDPOINT = `https://cognito-idp.${AWS_REGION}.amazonaws.com/`;
const STORE = 'gdym.session';

const MESSAGES: Record<string, string> = {
  NotAuthorizedException: 'E-posta veya şifre hatalı.',
  UserNotConfirmedException: 'Hesabınız henüz doğrulanmadı.',
  UsernameExistsException: 'Bu e-posta ile zaten bir hesap var.',
  CodeMismatchException: 'Doğrulama kodu hatalı.',
  ExpiredCodeException: 'Kodun süresi dolmuş, yeni kod isteyin.',
  InvalidPasswordException: 'Şifre en az 8 karakter olmalı, harf ve rakam içermeli.',
  LimitExceededException: 'Çok fazla deneme yaptınız, biraz sonra tekrar deneyin.',
  UserNotFoundException: 'E-posta veya şifre hatalı.',
};

interface AuthResult {
  IdToken: string;
  RefreshToken?: string;
}
interface CognitoResponse {
  AuthenticationResult: AuthResult;
}
interface JwtClaims {
  sub: string;
  email: string;
  name: string;
  exp: number;
}

async function call<T = unknown>(target: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}` },
    body: JSON.stringify({ ClientId: COGNITO_CLIENT_ID, ...body }),
  });
  const data = (await res.json().catch(() => ({}))) as { __type?: string; message?: string };
  if (!res.ok) {
    const code = (data.__type || '').split('#').pop() || '';
    throw new ApiError(MESSAGES[code] || data.message || 'Kimlik doğrulama hatası', { code });
  }
  return data as T;
}

function decodeJwt(token: string): JwtClaims {
  const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as JwtClaims;
}

function saveSession(result: AuthResult, prevRefresh?: string): Required<Session> {
  const claims = decodeJwt(result.IdToken);
  const session = {
    idToken: result.IdToken,
    refreshToken: result.RefreshToken || prevRefresh || '',
    expiresAt: claims.exp * 1000,
    user: { id: claims.sub, email: claims.email, name: claims.name },
  };
  localStorage.setItem(STORE, JSON.stringify(session));
  return session;
}

export const cognito: AuthApi = {
  async signUp({ email, password, name }) {
    await call('SignUp', {
      Username: email,
      Password: password,
      UserAttributes: [{ Name: 'email', Value: email }, { Name: 'name', Value: name }],
    });
    return { needsConfirmation: true };
  },
  confirm: ({ email, code }) => call('ConfirmSignUp', { Username: email, ConfirmationCode: code }),
  resendCode: ({ email }) => call('ResendConfirmationCode', { Username: email }),
  async signIn({ email, password }) {
    const r = await call<CognitoResponse>('InitiateAuth', {
      AuthFlow: 'USER_PASSWORD_AUTH',
      AuthParameters: { USERNAME: email, PASSWORD: password },
    });
    return saveSession(r.AuthenticationResult);
  },
  forgotPassword: ({ email }) => call('ForgotPassword', { Username: email }),
  confirmForgotPassword: ({ email, code, password }) =>
    call('ConfirmForgotPassword', { Username: email, ConfirmationCode: code, Password: password }),
  signOut() {
    localStorage.removeItem(STORE);
  },
  /** Gecerli oturumu dondurur; suresi dolmak uzereyse yeniler */
  async getSession() {
    let s: Required<Session> | null;
    try {
      s = JSON.parse(localStorage.getItem(STORE) || 'null');
    } catch {
      s = null;
    }
    if (!s) return null;
    if (Date.now() < s.expiresAt - 60_000) return s;
    if (!s.refreshToken) return null;
    try {
      const r = await call<CognitoResponse>('InitiateAuth', {
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        AuthParameters: { REFRESH_TOKEN: s.refreshToken },
      });
      return saveSession(r.AuthenticationResult, s.refreshToken);
    } catch {
      localStorage.removeItem(STORE);
      return null;
    }
  },
};
