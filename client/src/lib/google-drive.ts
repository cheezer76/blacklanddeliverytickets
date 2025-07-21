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
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (response: any) => {
        if (response.error) {
          reject(new Error(response.error));
          return;
        }
        
        accessToken = response.access_token;
        isSignedIn = true;
        resolve();
      },
    });

    tokenClient.requestAccessToken();
  });
}

export async function uploadToGoogleDrive(file: Blob, fileName: string): Promise<string> {
  try {
    // Ensure user is signed in
    if (!isSignedIn || !accessToken) {
      await signInToGoogleDrive();
    }

    // Create metadata for the file
    const metadata = {
      name: fileName,
      parents: [import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || undefined].filter(Boolean),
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