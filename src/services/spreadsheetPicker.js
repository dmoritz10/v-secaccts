import { reactive } from 'vue';

export const spreadsheetPicker = reactive({
  visible: false,
  loading: false,
  files: [],
  error: '',
  backupPrefix: '',
});

let resolvePicker = null;

export function selectSpreadsheet(accessToken, backupPrefix = '') {
  return new Promise((resolve) => {
    resolvePicker = resolve;

    spreadsheetPicker.files = [];
    spreadsheetPicker.error = '';
    spreadsheetPicker.backupPrefix = backupPrefix;
    spreadsheetPicker.loading = true;
    spreadsheetPicker.visible = true;

    fetchSpreadsheets(accessToken);
  });
}

async function fetchSpreadsheets(accessToken) {
  try {
    const files = [];
    let pageToken = null;

    do {
      const params = new URLSearchParams({
        q: "mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false",
        fields: 'nextPageToken,files(id,name,modifiedTime)',
        orderBy: 'modifiedTime desc',
        pageSize: '100',
      });

      if (pageToken) {
        params.set('pageToken', pageToken);
      }

      const response = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Google Drive API error: ${response.status}`);
      }

      const data = await response.json();

      files.push(...(data.files || []));
      pageToken = data.nextPageToken;
    } while (pageToken);

    spreadsheetPicker.files = files;
  } catch (error) {
    spreadsheetPicker.error = error.message;
    console.error('Spreadsheet picker:', error);
  } finally {
    spreadsheetPicker.loading = false;
  }
}

export function closeSpreadsheetPicker(file = null) {
  spreadsheetPicker.visible = false;

  resolvePicker?.(file ? { id: file.id, name: file.name } : null);

  resolvePicker = null;
}
