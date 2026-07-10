import type { AppBindings } from "../app/lib/context.server";

type TaskMessage = {
	idempotencyKey: string;
	type: "booking_notification" | "message_notification" | "media_sync" | "listing_review" | "verification_review";
	entityId: string;
	createdAt: string;
};

type QueueBatch = MessageBatch<TaskMessage>;

export async function handleQueue(batch: QueueBatch, env: AppBindings) {
	for (const message of batch.messages) {
		try {
			const task = message.body;
			if (!task?.idempotencyKey || !env.DB) {
				message.ack();
				continue;
			}
			const row = await env.DB.prepare("SELECT status FROM notification_outbox WHERE idempotency_key = ? LIMIT 1").bind(task.idempotencyKey).first<{ status: string }>();
			if (row?.status === "processed") {
				message.ack();
				continue;
			}
			await env.DB.prepare("UPDATE notification_outbox SET status = 'processing', attempts = attempts + 1 WHERE idempotency_key = ?").bind(task.idempotencyKey).run();
			if (env.EMAIL && env.AUTH_EMAIL_FROM) {
				const recipient = await env.DB.prepare("SELECT COALESCE(u.email, '') AS email FROM notification_outbox n LEFT JOIN listings l ON l.id = n.entity_id LEFT JOIN users u ON u.id = l.owner_id WHERE n.idempotency_key = ? LIMIT 1").bind(task.idempotencyKey).first<{ email: string }>();
				if (recipient?.email) await env.EMAIL.send({ from: env.AUTH_EMAIL_FROM, to: recipient.email, subject: "northline/property update", text: `There is a new ${task.type.replaceAll("_", " ")} to review in your account.` });
			}
			await env.DB.prepare("UPDATE notification_outbox SET status = 'processed', processed_at = ? WHERE idempotency_key = ?").bind(Date.now(), task.idempotencyKey).run();
			message.ack();
		} catch (error) {
			console.error(JSON.stringify({ event: "queue_task_failed", idempotencyKey: message.body?.idempotencyKey, error: error instanceof Error ? error.message : "unknown" }));
			message.retry({ delaySeconds: 30 });
		}
	}
}
