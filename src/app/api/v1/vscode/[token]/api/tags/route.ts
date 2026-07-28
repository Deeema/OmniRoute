import { handleCorsOptions } from "@/shared/utils/cors";
import { createOllamaTagsHandler, selectCodexPreferredModels } from "@/lib/vscode/ollamaRoutes";
import type { OllamaCatalogModel } from "@/lib/vscode/ollamaPayloads";
import { getReasoningVariantBaseModelId } from "@/app/api/v1/vscode/[token]/reasoningMetadata";
import { getVscodeModelGroupingKey } from "@/app/api/v1/vscode/[token]/modelPresentation";
import {
  expandVscodeServiceTierModels,
  getVscodeServiceTierVariantModelId,
  parseVscodeServiceTierVariantModelId,
} from "@/app/api/v1/vscode/[token]/serviceTierVariants";
import { getFamilyFirstPublishedModelId } from "@/app/api/v1/vscode/[token]/familyFirstModelIds";
import { isUsableChatModel } from "@/app/api/v1/vscode/[token]/usableChatModel";

function filterCanonicalTagModels(models: OllamaCatalogModel[]) {
  const allModelIds = new Set(
    models.map((model) => (model.id || model.root || model.name || "").trim()).filter(Boolean)
  );
  const groupedModels = new Map<string, OllamaCatalogModel>();
  const orderedGroupKeys: string[] = [];

  for (const model of models) {
    const modelId = (model.id || model.root || model.name || "").trim();
    if (!modelId) continue;

    const tierParsedModel = parseVscodeServiceTierVariantModelId(modelId);
    const baseModelId = getReasoningVariantBaseModelId(tierParsedModel.baseModelId);
    const canonicalModelId = tierParsedModel.serviceTier
      ? getVscodeServiceTierVariantModelId(baseModelId, tierParsedModel.serviceTier)
      : baseModelId;
    if (canonicalModelId !== modelId && allModelIds.has(canonicalModelId)) {
      continue;
    }

    const groupKey = tierParsedModel.serviceTier
      ? canonicalModelId
      : getVscodeModelGroupingKey(model) || canonicalModelId;
    const current = groupedModels.get(groupKey);
    if (!current) {
      groupedModels.set(groupKey, model);
      orderedGroupKeys.push(groupKey);
      continue;
    }

    const currentId = (current.id || current.root || current.name || "").trim();
    if (currentId !== groupKey && modelId === canonicalModelId) {
      groupedModels.set(groupKey, model);
    }
  }

  return orderedGroupKeys
    .map((groupKey) => groupedModels.get(groupKey))
    .filter(Boolean) as OllamaCatalogModel[];
}

export async function OPTIONS() {
  return handleCorsOptions();
}

export const GET = createOllamaTagsHandler({
  isUsableChatModel,
  selectModels: async (models) =>
    filterCanonicalTagModels(
      expandVscodeServiceTierModels(await selectCodexPreferredModels(models))
    ),
  resolveTagModelId: ({ actualModelId, family }) =>
    getFamilyFirstPublishedModelId(actualModelId, family),
});
