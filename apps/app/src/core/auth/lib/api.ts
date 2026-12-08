import { createApiClient } from '../../api';
import { accessToken } from './supabase';

/** The backend client, signed in as the session's User. */
export const api = createApiClient({ getToken: accessToken });
