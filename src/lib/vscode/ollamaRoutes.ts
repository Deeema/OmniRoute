import { getUnifiedModelsResponse } from "@/app/api/v1/models/catalog";
import { getProviderConnections } from "@/lib/db/providers";
import { getCanonicalModelMetadata } from "@/lib/modelMetadataRegistry";
import { CORS_HEADERS } from "@/shared/utils/cors";
import { getFamilyFirstModelCandidates } from "@/lib/vscode/familyFirstModelIds";
import { withPathTokenApiKey } from "@/lib/vscode/tokenizedRequest";
import {
  buildOllamaShowPayload,
  buildOllamaTagModel,
  getOllamaCatalogModelId,
  getOllamaCatalogModelName,
  getOllamaModelFamily,
  getRequestedOllamaModelName,
  type OllamaCatalogModel,
} from "@/lib/vscode/ollamaPayloads";

export type OllamaRouteParams = { params?: Promise<{ token: string }> | { token: string } };

type CatalogFetchResult =
  { ok: false; response: Response } | { ok: true; models: OllamaCatalogModel[] };

async function fetchUsableCatalogModels(
  request: Request,
  params: OllamaRouteParams["params"],
  isUsableChatModel: (model: OllamaCatalogModel) => boolean
): Promise<CatalogFetchResult> {
  const resolvedParams = params ? await params : undefined;
  const authorizedRequest = withPathTokenApiKey(request, resolvedParams?.token);
  const catalogResponse = await getUnifiedModelsResponse(authorizedRequest, {
    "Content-Type": "application/json",
    ...CORS_HEADERS,
  });
  const catalogBody = (await catalogResponse.json()) as { data?: OllamaCatalogModel[] };

  if (!catalogResponse.ok) {
    return {
      ok: false,
      response: Response.json(catalogBody, {
        status: catalogResponse.status,
        headers: { ...CORS_HEADERS },
      }),
    };
  }

  return {
    ok: true,
    models: Array.isArray(catalogBody.data) ? catalogBody.data.filter(isUsableChatModel) : [],
  };
}

function resolveCanonicalFamily(
  model: OllamaCatalogModel,
  options?: { stripReasoningVariant?: boolean }
) {
  const canonicalMetadata = getCanonicalModelMetadata({
    provider: model.owned_by || null,
    model: model.root || model.id || model.name || null,
  });
  const family = getOllamaModelFamily(model, canonicalMetadata?.metadata.family || null, {
    rawModelId: options?.stripReasoningVariant ? getOllamaCatalogModelName(model) : undefined,
    stripReasoningVariant: options?.stripReasoningVariant,
  });
  return { canonicalMetadata, family };
}

function isCodexOwnedModel(model: OllamaCatalogModel) {
  const owner = typeof model.owned_by === "string" ? model.owned_by.trim().toLowerCase() : "";
  const modelName = getOllamaCatalogModelName(model).toLowerCase();

  return owner === "codex" || modelName.startsWith("cx/") || modelName.startsWith("codex/");
}

/** When Codex is the only active provider, publish just its models. */
export async function selectCodexPreferredModels<T extends OllamaCatalogModel>(
  models: T[]
): Promise<T[]> {
  const activeConnections = (await getProviderConnections({ isActive: true })) as Array<{
    provider?: string;
  }>;
  const activeProviders = new Set(
    activeConnections
      .map((connection) =>
        typeof connection.provider === "string" ? connection.provider.trim().toLowerCase() : ""
      )
      .filter(Boolean)
  );

  const preferCodexOnly =
    activeProviders.size > 0 &&
    Array.from(activeProviders).every((provider) => provider === "codex");
  if (!preferCodexOnly) return models;

  const codexModels = models.filter(isCodexOwnedModel);
  return codexModels.length > 0 ? codexModels : models;
}

export type OllamaShowRouteConfig = {
  /** Expands the catalog into the model list the surface publishes (service tiers, raw variants, …). */
  expandModels: (models: OllamaCatalogModel[]) => OllamaCatalogModel[];
  getDisplayName: (model: OllamaCatalogModel) => string;
  /** Model id echoed back in the payload, e.g. the requested alias or a family-first published id. */
  resolveResponseModelId: (context: {
    model: OllamaCatalogModel;
    actualModelId: string;
    family: string;
    requestedName: string;
  }) => string;
  isUsableChatModel: (model: OllamaCatalogModel) => boolean;
};

/** Builds the `POST /api/show` handler shared by the tokenized and raw Ollama-compatible surfaces. */
export function createOllamaShowHandler(config: OllamaShowRouteConfig) {
  return async function POST(request: Request, { params }: OllamaRouteParams = {}) {
    const payload = await request
      .clone()
      .json()
      .catch(() => null);
    const requestedName = getRequestedOllamaModelName(payload);

    if (!requestedName) {
      return Response.json(
        { error: "Model name is required" },
        { status: 400, headers: { ...CORS_HEADERS } }
      );
    }

    const catalog = await fetchUsableCatalogModels(request, params, config.isUsableChatModel);
    if (!catalog.ok) return catalog.response;

    const model = config.expandModels(catalog.models).find((entry) => {
      const { canonicalMetadata, family } = resolveCanonicalFamily(entry);
      return [
        entry.id,
        entry.name,
        entry.root,
        canonicalMetadata?.qualifiedId,
        canonicalMetadata?.model,
        ...getFamilyFirstModelCandidates(getOllamaCatalogModelId(entry), family),
      ].some((value) => value === requestedName);
    });

    if (!model) {
      return Response.json(
        { error: `Model not found: ${requestedName}` },
        { status: 404, headers: { ...CORS_HEADERS } }
      );
    }

    const actualModelId = getOllamaCatalogModelId(model);
    const { canonicalMetadata, family } = resolveCanonicalFamily(model);

    return Response.json(
      buildOllamaShowPayload(model, {
        modelId: config.resolveResponseModelId({ model, actualModelId, family, requestedName }),
        displayName: config.getDisplayName(model),
        family,
        architectureSource:
          canonicalMetadata?.providerAlias ||
          canonicalMetadata?.provider ||
          model.owned_by ||
          family ||
          "model",
      }),
      { headers: { ...CORS_HEADERS } }
    );
  };
}

export type OllamaTagsRouteConfig = {
  /** Narrows and expands the usable catalog into the tags the surface publishes. */
  selectModels: (
    models: OllamaCatalogModel[]
  ) => OllamaCatalogModel[] | Promise<OllamaCatalogModel[]>;
  resolveTagModelId: (context: {
    model: OllamaCatalogModel;
    actualModelId: string;
    family: string;
  }) => string;
  isUsableChatModel: (model: OllamaCatalogModel) => boolean;
};

/** Builds the `GET /api/tags` handler shared by the tokenized and raw Ollama-compatible surfaces. */
export function createOllamaTagsHandler(config: OllamaTagsRouteConfig) {
  return async function GET(request: Request, { params }: OllamaRouteParams = {}) {
    const catalog = await fetchUsableCatalogModels(request, params, config.isUsableChatModel);
    if (!catalog.ok) return catalog.response;

    const selectedModels = await config.selectModels(catalog.models);
    const models = selectedModels.map((model) => {
      const actualModelId = model.id || model.root || "unknown";
      const { family } = resolveCanonicalFamily(model, { stripReasoningVariant: true });
      return buildOllamaTagModel(model, {
        modelId: config.resolveTagModelId({ model, actualModelId, family }),
        family,
      });
    });

    return Response.json({ models }, { headers: { ...CORS_HEADERS } });
  };
}
