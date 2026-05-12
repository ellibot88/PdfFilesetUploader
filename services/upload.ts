export interface UploadedFile {
  id: string;
  name: string;
  path: string;
  size: number;
  contentType: string;
  created: string;
}

export interface UploadOptions {
  filesetId: string;
  directoryPath?: string;
  onProgress?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
}

export async function uploadPdfToFileset(
  file: File,
  options: UploadOptions,
): Promise<UploadedFile> {
  if (file.type && file.type !== 'application/pdf') {
    throw new Error(`Expected a PDF, got "${file.type || 'unknown type'}".`);
  }

  if (!options.filesetId) {
    throw new Error('A fileset ID is required.');
  }

  const url = `/domo/files/v1/filesets/${options.filesetId}/files`;
  const directoryPath = options.directoryPath ?? '';

  const formData = new FormData();
  formData.append('file', file, file.name);
  formData.append('createFileRequest', JSON.stringify({ directoryPath }));

  return await sendMultipart(url, formData, options);
}

function sendMultipart(
  url: string,
  formData: FormData,
  options: UploadOptions,
): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    if (options.onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          options.onProgress!(event.loaded, event.total);
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (err) {
          reject(new Error(`Upload succeeded but response was not JSON: ${xhr.responseText}`));
        }
      } else {
        reject(buildHttpError(xhr));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during upload. Check the proxyId and your Domo session.'));
    };

    if (options.signal) {
      const onAbort = () => {
        xhr.abort();
        reject(new DOMException('Upload aborted', 'AbortError'));
      };
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.send(formData);
  });
}

function buildHttpError(xhr: XMLHttpRequest): Error {
  let detail = xhr.responseText;
  try {
    const parsed = JSON.parse(xhr.responseText);
    detail = parsed?.message || parsed?.error || JSON.stringify(parsed);
  } catch {
    // keep raw response
  }
  return new Error(`Upload failed (${xhr.status}): ${detail || xhr.statusText}`);
}
