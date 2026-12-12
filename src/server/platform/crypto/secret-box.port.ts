/** Encrypts small secrets (2FA secrets, the Google service account key) before they are stored. AES-256-GCM in production. */
export interface SecretBox {
  seal(plain: string): Uint8Array;
  open(sealed: Uint8Array): string;
}
