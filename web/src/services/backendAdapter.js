import { useMockBackend } from '../config/firebase';
import { mockBackend } from './mockBackend';
import { firebaseBackend } from './firebaseBackend';

export const isMockMode = useMockBackend;
export const backend = useMockBackend ? mockBackend : firebaseBackend;
