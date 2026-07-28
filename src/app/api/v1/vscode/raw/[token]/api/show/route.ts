import { handleCorsOptions } from "@/shared/utils/cors";
import { createOllamaShowHandler } from "@/lib/vscode/ollamaRoutes";
import {
  expandVscodeRawModels,
  getVscodeRawModelDisplayName,
} from "@/app/api/v1/vscode/[token]/models/route";
import { isUsableChatModel } from "@/app/api/v1/vscode/[token]/usableChatModel";

export async function OPTIONS() {
  return handleCorsOptions();
}

export const POST = createOllamaShowHandler({
  isUsableChatModel,
  expandModels: expandVscodeRawModels,
  getDisplayName: getVscodeRawModelDisplayName,
  resolveResponseModelId: ({ actualModelId }) => actualModelId,
});
