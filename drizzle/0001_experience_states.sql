CREATE TABLE "experience_states" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"world_id" text NOT NULL,
	"location_id" text NOT NULL,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"stage" text NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"inventory" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"completed" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"counters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"rewards" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"replay_count" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "exp_stage_nonempty" CHECK (length("experience_states"."stage") > 0),
	CONSTRAINT "exp_flags_array" CHECK (jsonb_typeof("experience_states"."flags") = 'array'),
	CONSTRAINT "exp_inventory_array" CHECK (jsonb_typeof("experience_states"."inventory") = 'array'),
	CONSTRAINT "exp_completed_array" CHECK (jsonb_typeof("experience_states"."completed") = 'array'),
	CONSTRAINT "exp_rewards_array" CHECK (jsonb_typeof("experience_states"."rewards") = 'array'),
	CONSTRAINT "exp_counters_object" CHECK (jsonb_typeof("experience_states"."counters") = 'object'),
	CONSTRAINT "exp_replay_nonneg" CHECK ("experience_states"."replay_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "experience_states" ADD CONSTRAINT "experience_states_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_states" ADD CONSTRAINT "experience_states_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_states" ADD CONSTRAINT "experience_states_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exp_user_loc_uq" ON "experience_states" USING btree ("user_id","location_id");--> statement-breakpoint
CREATE INDEX "exp_user_idx" ON "experience_states" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "exp_loc_idx" ON "experience_states" USING btree ("location_id");