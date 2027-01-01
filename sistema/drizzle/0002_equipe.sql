CREATE TABLE "capacitacao_participantes" (
	"capacitacao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	CONSTRAINT "capacitacao_participantes_capacitacao_id_profissional_id_pk" PRIMARY KEY("capacitacao_id","profissional_id")
);
--> statement-breakpoint
CREATE TABLE "capacitacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"data" date NOT NULL,
	"carga_horaria" numeric(5, 1) NOT NULL,
	"instrutor" text,
	"situacao" text NOT NULL,
	"conteudo" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "escalas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profissional_id" uuid NOT NULL,
	"data" date NOT NULL,
	"inicio" time NOT NULL,
	"fim" time NOT NULL,
	"atividade" text NOT NULL,
	"local" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ocorrencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"data" date NOT NULL,
	"tipo" text NOT NULL,
	"situacao" text NOT NULL,
	"profissional_id" uuid,
	"descricao" text NOT NULL,
	"providencias" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planos_desenvolvimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"profissional_id" uuid NOT NULL,
	"acoes" text NOT NULL,
	"prazo" date NOT NULL,
	"situacao" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profissionais" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"categoria" text NOT NULL,
	"registro" text,
	"email" text,
	"telefone" text,
	"carga_horaria" integer NOT NULL,
	"area" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reuniao_participantes" (
	"reuniao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	CONSTRAINT "reuniao_participantes_reuniao_id_profissional_id_pk" PRIMARY KEY("reuniao_id","profissional_id")
);
--> statement-breakpoint
CREATE TABLE "reunioes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"data" date NOT NULL,
	"hora" time,
	"local" text,
	"pauta" text,
	"registro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "capacitacao_participantes" ADD CONSTRAINT "capacitacao_participantes_capacitacao_id_capacitacoes_id_fk" FOREIGN KEY ("capacitacao_id") REFERENCES "public"."capacitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capacitacao_participantes" ADD CONSTRAINT "capacitacao_participantes_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalas" ADD CONSTRAINT "escalas_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planos_desenvolvimento" ADD CONSTRAINT "planos_desenvolvimento_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reuniao_participantes" ADD CONSTRAINT "reuniao_participantes_reuniao_id_reunioes_id_fk" FOREIGN KEY ("reuniao_id") REFERENCES "public"."reunioes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reuniao_participantes" ADD CONSTRAINT "reuniao_participantes_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "escalas_data_idx" ON "escalas" USING btree ("data");--> statement-breakpoint
CREATE INDEX "escalas_profissional_idx" ON "escalas" USING btree ("profissional_id","data");