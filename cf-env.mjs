import { env } from "cloudflare:workers";
globalThis.CF_DB = true;
globalThis.CF_ENV = env; // the connection string can only be read during a request
