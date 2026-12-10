import { DEMO_MODE } from '../config';
import type { Api } from '../types';
import { awsApi } from './aws';
import { mockApi } from './mock';

export const api: Api = DEMO_MODE ? mockApi : awsApi;
