declare const BELA_PUBLIC_API_URL: string;
declare const BELA_PUBLIC_GOOGLE_CLIENT_ID: string;

export const environment = {
  apiUrl: typeof BELA_PUBLIC_API_URL === 'string' ? BELA_PUBLIC_API_URL : '',
  googleClientId:
    typeof BELA_PUBLIC_GOOGLE_CLIENT_ID === 'string' ? BELA_PUBLIC_GOOGLE_CLIENT_ID : '',
};
