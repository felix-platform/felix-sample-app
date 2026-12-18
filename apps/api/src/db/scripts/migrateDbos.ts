import config from "../../../felix.config.ts";
import { DBOS } from "@dbos-inc/dbos-sdk";
import { Client } from "pg";

const connectionString = config.dbCredentials.url;

await DBOS.migrate(connectionString);

const client = new Client({ connectionString });
await client.connect();
try {
  await client.query(`
    GRANT USAGE ON SCHEMA dbos TO app_user;
    GRANT
      INSERT (
        workflow_uuid, status, name, class_name, config_name, queue_name,
        authenticated_user, assumed_role, authenticated_roles, executor_id,
        application_version, application_id, recovery_attempts, workflow_timeout_ms,
        workflow_deadline_epoch_ms, inputs, deduplication_id, priority,
        queue_partition_key, forked_from, parent_workflow_id, serialization,
        creator_xid, delay_until_epoch_ms, attributes, schedule_name,
        debounce_deadline_epoch_ms, is_debounced, application_name, object_name,
        object_id, owner_xid
      ),
      SELECT (
        workflow_uuid, status, name, class_name, config_name, queue_name,
        executor_id, creator_xid, serialization, object_name, object_id
      ),
      UPDATE (creator_xid)
      ON dbos.workflow_status TO app_user;
    GRANT INSERT (workflow_uuid, inputs), SELECT (workflow_uuid)
      ON dbos.workflow_input TO app_user;
  `);
} finally {
  await client.end();
}
