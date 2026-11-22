import { io } from 'socket.io-client';
import { getAccessToken } from './api';

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function createSocket() {
  return io(SOCKET_URL, {
    auth: { token: getAccessToken() },
  });
}
