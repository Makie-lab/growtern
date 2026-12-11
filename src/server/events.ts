/**
 * Canonical event envelope written to the transactional outbox (ADD §5.5, §8.2, asyncapi.yaml).
 * Always call inside the same transaction as the state change it describes.
 * Payloads carry identifiers and state only: no answers, scores, contacts, tokens or messages.
 */
import { randomUUID } from "node:crypto";
import type { Queryable } from "@/server/db/client";

type EventSpec = { channel: string; aggregateType: string; dataKeys: readonly string[] };

export const EVENTS = {
  AssessmentCompleted: { channel: "assessment.completed.v1", aggregateType: "AssessmentAttempt", dataKeys: ["state"] },
  AccountRegistered: { channel: "account.registered.v1", aggregateType: "Account", dataKeys: ["state"] },
  ConsultationRequested: { channel: "consultation.requested.v1", aggregateType: "Consultation", dataKeys: ["state"] },
  ConsultationStateChanged: {
    channel: "consultation.state-changed.v1",
    aggregateType: "Consultation",
    dataKeys: ["state", "previousState"],
  },
} as const satisfies Record<string, EventSpec>;

export type EventType = keyof typeof EVENTS;

export interface OutboxEvent {
  eventId: string;
  schemaVersion: 1;
  eventType: EventType;
  occurredAt: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  correlationId: string;
  data: Record<string, string>;
}

export async function recordEvent(
  tx: Queryable,
  input: {
    eventType: EventType;
    aggregateId: string;
    aggregateVersion: number;
    correlationId?: string;
    data: Record<string, string>;
  }
): Promise<OutboxEvent> {
  const spec = EVENTS[input.eventType];
  const keys = Object.keys(input.data);
  if (keys.some((k) => !spec.dataKeys.includes(k as never))) {
    throw new Error(`Event ${input.eventType} data may only contain: ${spec.dataKeys.join(", ")}`);
  }
  const event: OutboxEvent = {
    eventId: randomUUID(),
    schemaVersion: 1,
    eventType: input.eventType,
    occurredAt: new Date().toISOString(),
    aggregateType: spec.aggregateType,
    aggregateId: input.aggregateId,
    aggregateVersion: input.aggregateVersion,
    correlationId: input.correlationId ?? randomUUID(),
    data: input.data,
  };
  await tx.query(
    `INSERT INTO outbox_events
       (event_id, channel, event_type, schema_version, aggregate_type, aggregate_id, aggregate_version, correlation_id, occurred_at, data)
     VALUES ($1::uuid, $2, $3, 1, $4, $5::uuid, $6, $7::uuid, $8::timestamptz, $9)`,
    [
      event.eventId,
      spec.channel,
      event.eventType,
      event.aggregateType,
      event.aggregateId,
      event.aggregateVersion,
      event.correlationId,
      event.occurredAt,
      JSON.stringify(event.data),
    ]
  );
  return event;
}
