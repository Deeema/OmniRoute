import { handleCorsOptions } from "@/shared/utils/cors";
import { createOllamaShowHandler } from "@/lib/vscode/ollamaRoutes";
import { getVscodeModelDisplayName } from "@/app/api/v1/vscode/[token]/modelPresentation";
import { expandVscodeServiceTierModels } from "@/app/api/v1/vscode/[token]/serviceTierVariants";
import { getFamilyFirstPublishedModelId } from "@/app/api/v1/vscode/[token]/familyFirstModelIds";
import { isUsableChatModel } from "@/app/api/v1/vscode/[token]/usableChatModel";

export async function OPTIONS() {
  return handleCorsOptions();
}

export const POST = createOllamaShowHandler({
  isUsableChatModel,
  expandModels: expandVscodeServiceTierModels,
  getDisplayName: getVscodeModelDisplayName,
  resolveResponseModelId: ({ actualModelId, family, requestedName }) =>
    requestedName || getFamilyFirstPublishedModelId(actualModelId, family),
});
