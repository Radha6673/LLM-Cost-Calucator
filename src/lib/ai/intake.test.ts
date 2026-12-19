import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import {
  type AnthropicMessagesClient,
  INTAKE_MODEL_ID,
  extractWorkloadFromDescription,
  intakeRequestSchema,
} from "./intake";

describe("intakeRequestSchema", () => {
  it("rejects overly short or overly long descriptions", () => {
    expect(intakeRequestSchema.safeParse({ description: "too short" }).success).toBe(false);
    expect(
      intakeRequestSchema.safeParse({ description: "a".repeat(4001) }).success
    ).toBe(false);
    expect(
      intakeRequestSchema.safeParse({
        description: "We process 500k customer support chats per month on GPT-4o.",
      }).success
    ).toBe(true);
  });
});

describe("extractWorkloadFromDescription", () => {
  it("extracts validated workload fields and assumptions using forced tool use", async () => {
    const createMock = vi.fn().mockResolvedValue({
      id: "msg_123",
      type: "message",
      role: "assistant",
      model: INTAKE_MODEL_ID,
      stop_reason: "tool_use",
      stop_sequence: null,
      usage: {
        input_tokens: 850,
        output_tokens: 180,
      },
      content: [
        {
          type: "tool_use",
          id: "toolu_123",
          name: "extract_workload",
          input: {
            workloadName: "Customer Support Triage",
            currentModelId: "gpt-4o",
            monthlyRequests: 500_000,
            avgInputTokensPerRequest: 1_500,
            avgOutputTokensPerRequest: 300,
            routedToEconomyPercent: 60,
            cacheableInputPercent: 50,
            cacheHitRatePercent: 80,
            batchEligiblePercent: 0,
            meterlinePlan: "none",
            assumptions: [
              "Converted ~16k daily tickets to 500,000 requests per 30-day month.",
              "Assumed 80% cache hit rate on shared support policy prompt.",
            ],
          },
        },
      ],
    } as unknown as Anthropic.Message);

    const mockClient: AnthropicMessagesClient = {
      messages: { create: createMock },
    };

    const result = await extractWorkloadFromDescription(
      "We run 500k customer support chats/mo on GPT-4o with a big static policy prompt.",
      mockClient
    );

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(result.fields.currentModelId).toBe("gpt-4o");
    expect(result.fields.monthlyRequests).toBe(500_000);
    expect(result.fields.routedToEconomyPercent).toBe(60);
    expect(result.assumptions).toHaveLength(2);
    expect(result.usage).toEqual({
      model: INTAKE_MODEL_ID,
      inputTokens: 850,
      outputTokens: 180,
    });
  });

  it("rejects extraction if the model returns an unsupported model ID", async () => {
    const mockClient: AnthropicMessagesClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          model: INTAKE_MODEL_ID,
          usage: { input_tokens: 500, output_tokens: 100 },
          content: [
            {
              type: "tool_use",
              id: "toolu_bad",
              name: "extract_workload",
              input: {
                workloadName: "Bad Model",
                currentModelId: "unknown-llm-99",
                monthlyRequests: 1000,
                avgInputTokensPerRequest: 500,
                avgOutputTokensPerRequest: 100,
                routedToEconomyPercent: 0,
                cacheableInputPercent: 0,
                cacheHitRatePercent: 0,
                batchEligiblePercent: 0,
                meterlinePlan: "none",
                assumptions: ["Test assumption"],
              },
            },
          ],
        } as unknown as Anthropic.Message),
      },
    };

    await expect(
      extractWorkloadFromDescription("We run 1000 requests on unknown model.", mockClient)
    ).rejects.toThrow();
  });

  it("throws when the response lacks an extract_workload tool_use block", async () => {
    const mockClient: AnthropicMessagesClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          model: INTAKE_MODEL_ID,
          usage: { input_tokens: 500, output_tokens: 50 },
          content: [{ type: "text", text: "Sorry, I cannot help." }],
        } as unknown as Anthropic.Message),
      },
    };

    await expect(
      extractWorkloadFromDescription("We run 1000 requests on gpt-4o.", mockClient)
    ).rejects.toThrow("Model did not return a structured workload extraction.");
  });
});
