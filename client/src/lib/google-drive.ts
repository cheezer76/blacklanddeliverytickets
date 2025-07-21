// Google Drive integration with OAuth2
declare global {
  interface Window {
    gapi: any;
  }
}

let gapi: any = null;
let isInitialized = false;
let isSignedIn = false;

// Load Google API script
const loadGoogleAPI = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (window.gapi) {
      gapi = window.gapi;
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.onload = () => {
      gapi = window.gapi;
      resolve();
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

export async function initializeGoogleDriveAuth(): Promise<void> {
  if (isInitialized) return;

  try {
    await loadGoogleAPI();
    
    await new Promise<void>((resolve, reject) => {
      gapi.load('auth2', {
        callback: resolve,
        onerror: reject,
      });
    });

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "331428219406-euj6v72jir272619c3s4gab7jj2ibmgr.apps.googleusercontent.com";
    if (!clientId) {
      throw new Error("Google Client ID not found. Please set VITE_GOOGLE_CLIENT_ID environment variable.");
    }

    await gapi.auth2.init({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.file'
    });

    isInitialized = true;
    
    // Check if user is already signed in
    const authInstance = gapi.auth2.getAuthInstance();
    isSignedIn = authInstance.isSignedIn.get();
    
  } catch (error) {
    console.error('Failed to initialize Google Drive auth:', error);
    throw new Error('Failed to initialize Google Drive authentication');
  }
}

export async function signInToGoogleDrive(): Promise<void> {
  if (!isInitialized) {
    await initializeGoogleDriveAuth();
  }

  const authInstance = gapi.auth2.getAuthInstance();
  
  if (!authInstance.isSignedIn.get()) {
    await authInstance.signIn();
    isSignedIn = true;
  }
}

export async function uploadToGoogleDrive(file: Blob, fileName: string): Promise<string> {
  try {
    // Ensure user is signed in
    if (!isSignedIn) {
      await signInToGoogleDrive();
    }

    // Load the Drive API
    await new Promise<void>((resolve, reject) => {
      gapi.load('client', {
        callback: resolve,
        onerror: reject,
      });
    });

    await gapi.client.init({
      discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'],
    });

    // Get the access token
    const authInstance = gapi.auth2.getAuthInstance();
    const user = authInstance.currentUser.get();
    const accessToken = user.getAuthResponse().access_token;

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
  return isSignedIn && isInitialized;
}