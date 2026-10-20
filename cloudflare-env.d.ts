declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    SHOP_LOGIN_USERNAME?: string;
    SHOP_LOGIN_PASSWORD_HASH?: string;
  }
}
