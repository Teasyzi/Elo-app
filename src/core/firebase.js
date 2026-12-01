// Instância única do Firebase Web SDK (app, Auth e Firestore) para todos os módulos.
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
    apiKey: 'AIzaSyAExc0XnqS2MjL3bTmvNNx2CnBbziiyJds',
    authDomain: 'elo-app-82e6e.firebaseapp.com',
    projectId: 'elo-app-82e6e',
    storageBucket: 'elo-app-82e6e.firebasestorage.app',
    messagingSenderId: '107299510923',
    appId: '1:107299510923:web:eb9c8b550ba4ecb3bc528e'
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
