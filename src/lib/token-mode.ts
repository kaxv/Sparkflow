/**
 * Controls whether user-entered API keys / tokens are stored directly in Firestore
 * without `enc:v1:` encryption.
 *
 * Set env var `ENCRYPT_TOKENS=false` to store tokens directly (unencrypted) as requested.
 * Default is `false` here per project requirement.
 *
 * Note: Re-enable encryption anytime by setting `ENCRYPT_TOKENS=true` in Cloudflare Workers env.
 */
export function shouldEncryptTokens(): boolean {
  return process.env.ENCRYPT_TOKENS === 'true';
}
