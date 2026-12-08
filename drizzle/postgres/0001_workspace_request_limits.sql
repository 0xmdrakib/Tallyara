CREATE TABLE "request_limits" (
	"owner" text NOT NULL,
	"scope" text NOT NULL,
	"used" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL,
	CONSTRAINT "request_limits_owner_scope_pk" PRIMARY KEY("owner","scope")
);
--> statement-breakpoint
CREATE INDEX "query_cache_expires_at_idx" ON "query_cache" USING btree ("expires_at");