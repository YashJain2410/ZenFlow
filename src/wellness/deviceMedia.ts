let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('panicanchor-media', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('media');
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        database = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function mediaRequest<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction('media', mode);
    const request = operation(transaction.objectStore('media'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

function mediaKey(accountId: string, id: string) {
  return JSON.stringify([accountId, id]);
}

export function storeMedia(accountId: string, id: string, blob: Blob) {
  return mediaRequest('readwrite', store => store.put(blob, mediaKey(accountId, id)));
}

export function getMedia(accountId: string, id: string): Promise<Blob | undefined> {
  return mediaRequest('readonly', store => store.get(mediaKey(accountId, id)));
}

export function deleteMedia(accountId: string, id: string) {
  return mediaRequest('readwrite', store => store.delete(mediaKey(accountId, id)));
}
