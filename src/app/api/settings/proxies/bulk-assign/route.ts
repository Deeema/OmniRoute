import { handleProxyBulkAssign } from "@/lib/api/proxyRegistryRouteHandlers";
import { requireManagementAuth } from "@/lib/api/requireManagementAuth";

export async function PUT(request: Request) {
  const authError = await requireManagementAuth(request);
  if (authError) return authError;
  return handleProxyBulkAssign(request);
}
