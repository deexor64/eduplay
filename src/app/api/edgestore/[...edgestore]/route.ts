import { initEdgeStore } from '@edgestore/server';
import { createEdgeStoreNextHandler } from '@edgestore/server/adapters/next/app';

function legacyRouter() {
  const es = initEdgeStore.create();
  return es.router({ publicFiles: es.fileBucket() });
}

export type EdgeStoreRouter = ReturnType<typeof legacyRouter>;

const handler = process.env.EDGE_STORE_ACCESS_KEY && process.env.EDGE_STORE_SECRET_KEY
  ? createEdgeStoreNextHandler({ router: legacyRouter() })
  : async () => Response.json({ error: "Uploads unavailable" }, { status: 503 });

export { handler as GET, handler as POST };
