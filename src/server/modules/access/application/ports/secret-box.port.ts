/** Encrypts small secrets (TOTP secrets) before they are stored. AES-256-GCM in production. */
export interface SecretBox {
  seal(plain: string): Uint8Array;
  open(sealed: Uint8Array): string;
}
