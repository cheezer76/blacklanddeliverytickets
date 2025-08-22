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

// Check for saved authentication token
const STORAGE_KEY = 'google_drive_token';
const TOKEN_EXPIRY_KEY = 'google_drive_token_expiry';

function saveToken(token: string, expiresIn: number) {
  const expiryTime = Date.now() + (expiresIn * 1000);
  localStorage.setItem(STORAGE_KEY, token);
  localStorage.setItem(TOKEN_EXPIRY_KEY, expiryTime.toString());
}

function loadSavedToken(): string | null {
  const token = localStorage.getItem(STORAGE_KEY);
  const expiry = localStorage.getItem(TOKEN_EXPIRY_KEY);
  
  if (!token || !expiry) return null;
  
  const expiryTime = parseInt(expiry);
  if (Date.now() >= expiryTime) {
    // Token expired, clear it
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
    return null;
  }
  
  return token;
}

function clearSavedToken() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(TOKEN_EXPIRY_KEY);
}

// Clear the current token (for sign out or expiration)
function clearToken() {
  clearSavedToken();
  accessToken = '';
  isSignedIn = false;
}

// Check and refresh token if needed
async function checkAndRefreshToken(): Promise<void> {
  // Check if current token is still valid
  const savedToken = loadSavedToken();
  if (savedToken && accessToken === savedToken) {
    // Token is still valid
    return;
  }
  
  if (savedToken) {
    // We have a saved token, use it
    accessToken = savedToken;
    isSignedIn = true;
    return;
  }
  
  // No valid token available, user needs to sign in again
  throw new Error('Authentication required. Please sign in to Google Drive again.');
}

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

    // Check for saved token
    const savedToken = loadSavedToken();
    if (savedToken) {
      accessToken = savedToken;
      isSignedIn = true;
      console.log('Restored saved Google Drive authentication');
    }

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
        
        // Save token for persistence
        const expiresIn = response.expires_in || 3600; // Default to 1 hour
        saveToken(accessToken, expiresIn);
        
        console.log('OAuth successful, access token received and saved, isSignedIn:', isSignedIn);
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
  
  // Check token expiration and refresh if needed
  await checkAndRefreshToken();

  console.log('Fetching Google Drive folders for parent:', parentId || 'root');
  try {
    // Always filter by parent - this ensures we only get subfolders of the current directory
    let query: string;
    let url: string;
    
    if (!parentId || parentId === "root") {
      // Root level: get both owned folders and shared folders, but no deep nesting
      // We'll get all folders first, then filter appropriately in JavaScript
      query = `mimeType='application/vnd.google-apps.folder' and trashed=false`;
      url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=name&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,owners,parents)`;
    } else {
      // Subfolder: ONLY get folders that are direct children of the specified parent
      query = `mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`;
      url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=name&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=files(id,name,owners,parents)`;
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
      
      // If we get a 401, clear authentication state
      if (response.status === 401) {
        console.log('Token expired, clearing authentication state');
        clearToken();
        throw new Error('Authentication expired. Please sign in again to Google Drive.');
      }
      
      throw new Error(`Failed to fetch folders: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Drive API response for parent', parentId, ':', result);
    
    if (!result.files) {
      console.warn('No files array in response:', result);
      return [];
    }
    
    // Filter folders based on current parent directory
    let filteredFiles = result.files;
    
    if (!parentId || parentId === "root") {
      // For root level, only show folders that are either:
      // 1. Owned by user and in root (no parents or parents includes 'root')
      // 2. Shared folders (to show shared folders at root level for easy access)
      filteredFiles = result.files.filter((folder: any) => {
        const isOwned = folder.owners && folder.owners.some((owner: any) => owner.me);
        const isShared = folder.owners && folder.owners.some((owner: any) => !owner.me);
        
        if (isOwned) {
          // For owned folders, show only root-level folders
          return !folder.parents || folder.parents.length === 0 || folder.parents.includes('root');
        } else if (isShared) {
          // Show shared folders at root level for easier discovery
          return true;
        }
        return false;
      });
    }
    // For non-root parentId, the API query already filters correctly
    
    // Check each folder to see if it has subfolders and add ownership info
    const folders = await Promise.all(filteredFiles.map(async (folder: any) => {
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
  // Check if we have a valid token (either in memory or saved)
  if (!isSignedIn || !accessToken) {
    const savedToken = loadSavedToken();
    if (savedToken) {
      accessToken = savedToken;
      isSignedIn = true;
      return true;
    }
    return false;
  }
  return isInitialized && true;
}

export function signOutGoogleDrive(): void {
  isSignedIn = false;
  accessToken = '';
  clearSavedToken();
  console.log('Signed out of Google Drive');
}

// Make a Google Drive file shareable and return the public link
export async function makeFileShareable(fileId: string): Promise<string> {
  try {
    if (!isSignedIn || !accessToken) {
      throw new Error('Not signed in to Google Drive');
    }

    // Create a permission to make the file public
    const permissionResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone'
      })
    });

    if (!permissionResponse.ok) {
      throw new Error(`Failed to make file shareable: ${permissionResponse.statusText}`);
    }

    // Return the shareable link
    return `https://drive.google.com/file/d/${fileId}/view`;
    
  } catch (error) {
    console.error('Error making file shareable:', error);
    throw new Error('Failed to make file shareable');
  }
}