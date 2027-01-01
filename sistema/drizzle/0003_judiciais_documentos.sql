CREATE TABLE "demanda_andamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"demanda_id" uuid NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	"autor_nome" text NOT NULL,
	"automatico" boolean DEFAULT false NOT NULL,
	"texto" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contadores" (
	"chave" text PRIMARY KEY NOT NULL,
	"valor" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "demandas_judiciais" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" text NOT NULL,
	"recebida_em" date NOT NULL,
	"orgao" text NOT NULL,
	"servicos" text NOT NULL,
	"prazo" date,
	"situacao" text NOT NULL,
	"profissional_id" uuid,
	"concluida_em" date,
	"observacoes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demandas_judiciais_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"categoria" text NOT NULL,
	"modelo" boolean DEFAULT false NOT NULL,
	"conteudo" jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"autor_nome" text NOT NULL,
	"alterado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "demanda_andamentos" ADD CONSTRAINT "demanda_andamentos_demanda_id_demandas_judiciais_id_fk" FOREIGN KEY ("demanda_id") REFERENCES "public"."demandas_judiciais"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandas_judiciais" ADD CONSTRAINT "demandas_judiciais_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "andamentos_demanda_idx" ON "demanda_andamentos" USING btree ("demanda_id","em");--> statement-breakpoint
CREATE INDEX "demandas_prazo_idx" ON "demandas_judiciais" USING btree ("prazo");