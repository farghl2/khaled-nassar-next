/** What a route knows about the device making the request. The IP is used for rate limits only, never stored. */
export type ClientInfo = {
  ipAddress: string | null;
  userAgent: string | null;
  country: string | null;
};
