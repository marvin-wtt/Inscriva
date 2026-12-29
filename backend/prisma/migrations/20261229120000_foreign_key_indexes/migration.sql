-- MySQL indexed every foreign key by itself, PostgreSQL does not. Without these,
-- lookups and the cascades of a delete scan the whole table.

-- CreateIndex
CREATE INDEX "beds_room_id_idx" ON "beds"("room_id");

-- CreateIndex
CREATE INDEX "event_retention_states_postponed_by_id_idx" ON "event_retention_states"("postponed_by_id");

-- CreateIndex
CREATE INDEX "files_event_id_idx" ON "files"("event_id");

-- CreateIndex
CREATE INDEX "files_registration_id_idx" ON "files"("registration_id");

-- CreateIndex
CREATE INDEX "files_message_id_idx" ON "files"("message_id");

-- CreateIndex
CREATE INDEX "files_message_delivery_id_idx" ON "files"("message_delivery_id");

-- CreateIndex
CREATE INDEX "files_message_template_id_idx" ON "files"("message_template_id");

-- CreateIndex
CREATE INDEX "files_newsletter_message_id_idx" ON "files"("newsletter_message_id");

-- CreateIndex
CREATE INDEX "message_deliveries_message_id_idx" ON "message_deliveries"("message_id");

-- CreateIndex
CREATE INDEX "message_deliveries_message_template_id_idx" ON "message_deliveries"("message_template_id");

-- CreateIndex
CREATE INDEX "message_deliveries_registration_id_idx" ON "message_deliveries"("registration_id");

-- CreateIndex
CREATE INDEX "message_templates_event_id_idx" ON "message_templates"("event_id");

-- CreateIndex
CREATE INDEX "messages_event_id_idx" ON "messages"("event_id");

-- CreateIndex
CREATE INDEX "newsletter_messages_sent_by_user_id_idx" ON "newsletter_messages"("sent_by_user_id");

-- CreateIndex
CREATE INDEX "program_items_event_id_idx" ON "program_items"("event_id");

-- CreateIndex
CREATE INDEX "rooms_event_id_idx" ON "rooms"("event_id");

-- CreateIndex
CREATE INDEX "tokens_user_id_idx" ON "tokens"("user_id");

