// Google Drive integration with new Google Identity Services (GIS)
declare global {
  interface Window {
    google: any;
    gapi: any;
  }
}

let isInitialized = false;
let isSignedIn = false;
let accessToken = '';

// Load Google Identity Services script
const loadGoogleIdentityServices = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

// Load Google API script for Drive API
const loadGoogleAPI = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (window.gapi) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.onload = () => {
      window.gapi.load('client', resolve);
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

export async function initializeGoogleDriveAuth(): Promise<void> {
  if (isInitialized) return;

  try {
    // Load both Google Identity Services and Google API
    await Promise.all([
      loadGoogleIdentityServices(),
      loadGoogleAPI()
    ]);

    const clientId = "331428219406-euj6v72jir272619c3s4gab7jj2ibmgr.apps.googleusercontent.com";

    // Initialize Google API client
    await window.gapi.client.init({
      discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'],
    });

    // Initialize Google Identity Services
    window.google.accounts.id.initialize({
      client_id: clientId,
    });

    isInitialized = true;
    
  } catch (error) {
    console.error('Failed to initialize Google Drive auth:', error);
    throw new Error('Failed to initialize Google Drive authentication');
  }
}

export async function signInToGoogleDrive(): Promise<void> {
  if (!isInitialized) {
    await initializeGoogleDriveAuth();
  }

  return new Promise((resolve, reject) => {
    const clientId = "331428219406-euj6v72jir272619c3s4gab7jj2ibmgr.apps.googleusercontent.com";
    
    // Use Google OAuth2 for Drive API access
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive',
      callback: (response: any) => {
        console.log('OAuth callback response:', response);
        if (response.error) {
          console.error('OAuth error:', response.error);
          reject(new Error(response.error));
          return;
        }
        
        accessToken = response.access_token;
        isSignedIn = true;
        console.log('OAuth successful, access token received, isSignedIn:', isSignedIn);
        resolve();
      },
    });

    tokenClient.requestAccessToken();
  });
}

// Get folders in a specific parent folder (or root if no parent specified)
export async function getDriveFolders(parentId?: string): Promise<Array<{id: string, name: string, hasSubfolders?: boolean}>> {
  if (!isSignedIn || !accessToken) {
    throw new Error('Not signed in to Google Drive');
  }

  console.log('Fetching Google Drive folders for parent:', parentId || 'root');
  try {
    // For root level, get both owned and shared folders
    let query: string;
    let url: string;
    
    if (!parentId) {
      // Root level: get folders in "My Drive" and "Shared with me"
      query = `mimeType='application/vnd.google-apps.folder' and trashed=false`;
      url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=name&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,owners)`;
    } else {
      // Subfolder: get folders within the specified parent
      const parentQuery = `'${parentId}' in parents`;
      query = `mimeType='application/vnd.google-apps.folder' and ${parentQuery} and trashed=false`;
      url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=name&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,owners)`;
    }
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    console.log('Drive API response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Drive API error response:', errorText);
      throw new Error(`Failed to fetch folders: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Drive API response for parent', parentId, ':', result);
    
    if (!result.files) {
      console.warn('No files array in response:', result);
      return [];
    }
    
    // Check each folder to see if it has subfolders and add ownership info
    const folders = await Promise.all(result.files.map(async (folder: any) => {
      const hasSubfolders = await checkForSubfolders(folder.id);
      const isShared = folder.owners && folder.owners.length > 0 && !folder.owners.some((owner: any) => owner.me);
      const displayName = isShared ? `${folder.name} (shared)` : folder.name;
      
      return {
        id: folder.id,
        name: displayName,
        hasSubfolders,
        isShared
      };
    }));
    
    // Sort folders: own folders first, then shared folders, both alphabetically
    folders.sort((a, b) => {
      if (a.isShared !== b.isShared) {
        return a.isShared ? 1 : -1; // Own folders first
      }
      return a.name.localeCompare(b.name);
    });
    
    return folders;
  } catch (error) {
    console.error('Error fetching Drive folders:', error);
    throw error;
  }
}

// Check if a folder has subfolders
async function checkForSubfolders(folderId: string): Promise<boolean> {
  try {
    const query = `mimeType='application/vnd.google-apps.folder' and '${folderId}' in parents and trashed=false`;
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&pageSize=1&includeItemsFromAllDrives=true&supportsAllDrives=true`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) return false;
    
    const result = await response.json();
    return result.files && result.files.length > 0;
  } catch (error) {
    console.error('Error checking subfolders:', error);
    return false;
  }
}

export async function uploadToGoogleDrive(file: Blob, fileName: string, folderId?: string): Promise<string> {
  try {
    // Ensure user is signed in
    if (!isSignedIn || !accessToken) {
      await signInToGoogleDrive();
    }

    // Create metadata for the file - use provided folderId or fallback to env variable
    const parents = [];
    if (folderId) {
      parents.push(folderId);
    } else if (import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID) {
      parents.push(import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID);
    }

    const metadata = {
      name: fileName,
      parents: parents.length > 0 ? parents : undefined,
    };

    // Create multipart form data
    const formData = new FormData();
    formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    formData.append('file', file);

    // Upload to Google Drive
    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    const result = await response.json();
    console.log(`File ${fileName} uploaded to Google Drive with ID: ${result.id}`);
    
    return result.id;
    
  } catch (error) {
    console.error('Google Drive upload error:', error);
    throw new Error('Failed to upload file to Google Drive. Please check your authentication and try again.');
  }
}

export function isGoogleDriveSignedIn(): boolean {
  return isSignedIn && isInitialized && !!accessToken;
}