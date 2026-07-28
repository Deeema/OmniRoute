import {
  buildReasoningConfigSchema,
  buildSupportedReasoningEfforts,
  getDefaultReasoningEffort,
  getReasoningEffortValues,
  getReasoningVariantBaseModelId,
  inferSelectedReasoningEffort,
  type VscodeCatalogModel,
} from "@/lib/vscode/reasoningMetadata";
import { parseVscodeServiceTierVariantModelId } from "@/lib/vscode/serviceTierVariants";

export type OllamaCatalogModel = {
  id?: string;
  name?: string;
  root?: string;
  parent?: string | null;
  owned_by?: string;
  type?: string;
  api_format?: string;
  context_length?: number;
  max_output_tokens?: number;
  capabilities?: Record<string, boolean>;
  input_modalities?: string[];
  output_modalities?: string[];
  supported_endpoints?: string[];
};

export function getOllamaCatalogModelId(model: OllamaCatalogModel) {
  return model.id || model.name || model.root || "unknown";
}

export function getOllamaCatalogModelName(model: OllamaCatalogModel) {
  return model.id || model.name || model.root || "";
}

export function normalizeArchitectureKey(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return normalized || "model";
}

export function normalizeArchitectureSource(value: string) {
  const normalized = value.trim().toLowerCase();
  if (normalized === "cx") return "codex";
  if (normalized === "gh") return "github";
  return value;
}

export function getRequestedOllamaModelName(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  const candidate = record.name ?? record.model;
  return typeof candidate === "string" && candidate.trim().length > 0 ? candidate.trim() : null;
}

export function getOllamaModelFamily(
  model: OllamaCatalogModel,
  canonicalFamily?: string | null,
  options: { rawModelId?: string; stripReasoningVariant?: boolean } = {}
) {
  const rawModelId = (options.rawModelId ?? getOllamaCatalogModelId(model)).trim();
  const { baseModelId: tierBaseModelId } = parseVscodeServiceTierVariantModelId(rawModelId);
  const baseModelId = options.stripReasoningVariant
    ? getReasoningVariantBaseModelId(tierBaseModelId)
    : tierBaseModelId;
  const modelFamily = baseModelId.includes("/")
    ? baseModelId.split("/").slice(1).join("/")
    : baseModelId;

  if (modelFamily) {
    return modelFamily;
  }

  if (canonicalFamily && canonicalFamily.trim().length > 0) {
    return canonicalFamily.trim();
  }

  return typeof model.owned_by === "string" && model.owned_by.trim().length > 0
    ? model.owned_by.trim()
    : "omniroute";
}

export function buildOllamaCapabilities(model: OllamaCatalogModel): string[] {
  const capabilities = ["completion"];
  if (model.capabilities?.vision) capabilities.push("vision");
  if (model.capabilities?.tool_calling) capabilities.push("tools");
  if (model.capabilities?.reasoning || model.capabilities?.thinking) capabilities.push("thinking");
  return capabilities;
}

/**
 * Reasoning-effort metadata that Ollama-compatible payloads repeat at every nesting level
 * (top level, `details`, `model_info`, and the merged `capabilities` object).
 */
export function buildOllamaReasoningMetadata(model: OllamaCatalogModel) {
  const reasoningEffortValues = getReasoningEffortValues(model as VscodeCatalogModel);
  if (!reasoningEffortValues) {
    return { reasoningEffortValues: undefined, fields: {} as Record<string, unknown> };
  }

  const selectedReasoningEffort =
    inferSelectedReasoningEffort(model as VscodeCatalogModel, reasoningEffortValues) || "none";
  const defaultReasoningEffort = getDefaultReasoningEffort(
    model as VscodeCatalogModel,
    reasoningEffortValues
  );
  const supportedReasoningEfforts =
    reasoningEffortValues.length > 0
      ? buildSupportedReasoningEfforts(reasoningEffortValues)
      : undefined;
  const configSchema = defaultReasoningEffort
    ? buildReasoningConfigSchema(reasoningEffortValues, defaultReasoningEffort)
    : undefined;

  return {
    reasoningEffortValues,
    fields: {
      supports_reasoning_effort: reasoningEffortValues,
      supportsReasoningEffort: reasoningEffortValues,
      supportedReasoningEfforts,
      defaultReasoningEffort,
      selected_reasoning_effort: selectedReasoningEffort,
      selectedReasoningEffort,
      ...(configSchema ? { configurationSchema: configSchema } : {}),
      ...(configSchema ? { configSchema } : {}),
    } as Record<string, unknown>,
  };
}

/** Payload returned by the Ollama-compatible `POST /api/show` routes. */
export function buildOllamaShowPayload(
  model: OllamaCatalogModel,
  options: { modelId: string; displayName: string; family: string; architectureSource: string }
) {
  const { modelId, displayName, family } = options;
  const actualModelId = getOllamaCatalogModelId(model);
  const architecture = normalizeArchitectureKey(
    normalizeArchitectureSource(options.architectureSource)
  );
  const { reasoningEffortValues, fields: reasoningFields } = buildOllamaReasoningMetadata(model);
  const modelCapabilities = reasoningEffortValues
    ? {
        ...(model.capabilities || {}),
        reasoning: true,
        thinking: true,
        ...reasoningFields,
      }
    : model.capabilities
      ? { ...model.capabilities }
      : undefined;

  return {
    model: modelId,
    remote_model: displayName,
    ...reasoningFields,
    license: "proprietary",
    modelfile: `FROM ${modelId}`,
    parameters: "",
    template: "",
    details: {
      parent_model: model.root || actualModelId || "",
      format: "openai",
      family,
      families: [family],
      parameter_size: "unknown",
      quantization_level: "dynamic",
      ...reasoningFields,
    },
    model_info: {
      "general.architecture": architecture,
      "general.basename": displayName,
      ...(typeof model.context_length === "number" ? { context_length: model.context_length } : {}),
      ...(typeof model.context_length === "number"
        ? { [`${architecture}.context_length`]: model.context_length }
        : {}),
      ...(typeof model.max_output_tokens === "number"
        ? { max_output_tokens: model.max_output_tokens }
        : {}),
      ...(Array.isArray(model.input_modalities)
        ? { input_modalities: model.input_modalities }
        : {}),
      ...(Array.isArray(model.output_modalities)
        ? { output_modalities: model.output_modalities }
        : {}),
      ...(Array.isArray(model.supported_endpoints)
        ? { supported_endpoints: model.supported_endpoints }
        : {}),
      ...(modelCapabilities ? { capabilities: modelCapabilities } : {}),
      ...reasoningFields,
    },
    capabilities: buildOllamaCapabilities(model),
  };
}

/** Entry of the `models` array returned by the Ollama-compatible `GET /api/tags` routes. */
export function buildOllamaTagModel(
  model: OllamaCatalogModel,
  options: { modelId: string; family: string }
) {
  const { modelId, family } = options;
  const contextLength = typeof model.context_length === "number" ? model.context_length : 0;
  const { fields: reasoningFields } = buildOllamaReasoningMetadata(model);

  return {
    name: modelId,
    model: modelId,
    modified_at: "2026-01-01T00:00:00Z",
    size: 0,
    digest: `omniroute:${modelId}`,
    ...reasoningFields,
    details: {
      format: "openai",
      family,
      parameter_size: contextLength > 0 ? `${contextLength} ctx` : "unknown",
      quantization_level: "dynamic",
      ...reasoningFields,
    },
  };
}
