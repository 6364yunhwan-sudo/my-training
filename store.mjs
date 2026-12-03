import { fresh } from './model.mjs';

const openDatabase = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('my-training-personal-v1', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('state');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('다른 탭에서 앱을 닫은 뒤 다시 시도해 주세요.'));
});

export async function load() {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction('state').objectStore('state').get('personal');
      request.onsuccess = () => resolve(request.result ?? fresh());
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

export async function save(next, expectedRevision) {
  const database = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('state', 'readwrite');
      const store = transaction.objectStore('state');
      const request = store.get('personal');
      let conflict = false;
      request.onsuccess = () => {
        if ((request.result?.revision ?? 0) !== expectedRevision) {
          conflict = true;
          transaction.abort();
          return;
        }
        store.put(next, 'personal');
      };
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(new Error(conflict
        ? '다른 탭에서 기록이 변경되었습니다. 현재 입력을 확인한 뒤 새로고침해 주세요.'
        : '기기에 저장할 수 없습니다. 저장 공간이나 브라우저 설정을 확인해 주세요.'));
    });
  } finally {
    database.close();
  }
}
