import { handleCorsOptions } from "@/shared/utils/cors";
import { createOllamaTagsHandler, selectCodexPreferredModels } from "@/lib/vscode/ollamaRoutes";
import { expandVscodeRawModels } from "@/app/api/v1/vscode/[token]/models/route";
import { isUsableChatModel } from "@/app/api/v1/vscode/[token]/usableChatModel";

export async function OPTIONS() {
  return handleCorsOptions();
}

export const GET = createOllamaTagsHandler({
  isUsableChatModel,
  selectModels: async (models) => expandVscodeRawModels(await selectCodexPreferredModels(models)),
  resolveTagModelId: ({ actualModelId }) => actualModelId,
});
