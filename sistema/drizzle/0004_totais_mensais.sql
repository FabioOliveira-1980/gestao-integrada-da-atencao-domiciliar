CREATE TABLE "envios_mensais" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unidade_id" uuid NOT NULL,
	"mes" text NOT NULL,
	"fonte" text NOT NULL,
	"observacao" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"autor_nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "envios_unidade_mes" UNIQUE("unidade_id","mes")
);
--> statement-breakpoint
CREATE TABLE "indicadores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"tipo" text NOT NULL,
	"sentido" text NOT NULL,
	"meta" integer,
	"ordem" integer NOT NULL,
	"destaque" boolean DEFAULT true NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "totais_mensais" (
	"envio_id" uuid NOT NULL,
	"indicador_id" uuid NOT NULL,
	"valor" numeric(12, 2) NOT NULL,
	CONSTRAINT "totais_mensais_envio_id_indicador_id_pk" PRIMARY KEY("envio_id","indicador_id")
);
--> statement-breakpoint
CREATE TABLE "unidades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"inicio" date NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "envios_mensais" ADD CONSTRAINT "envios_mensais_unidade_id_unidades_id_fk" FOREIGN KEY ("unidade_id") REFERENCES "public"."unidades"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "totais_mensais" ADD CONSTRAINT "totais_mensais_envio_id_envios_mensais_id_fk" FOREIGN KEY ("envio_id") REFERENCES "public"."envios_mensais"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "totais_mensais" ADD CONSTRAINT "totais_mensais_indicador_id_indicadores_id_fk" FOREIGN KEY ("indicador_id") REFERENCES "public"."indicadores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "envios_mes_idx" ON "envios_mensais" USING btree ("mes");--> statement-breakpoint
CREATE UNIQUE INDEX "indicadores_nome_idx" ON "indicadores" USING btree (lower("nome"));--> statement-breakpoint
CREATE INDEX "totais_indicador_idx" ON "totais_mensais" USING btree ("indicador_id");--> statement-breakpoint
CREATE UNIQUE INDEX "unidades_nome_idx" ON "unidades" USING btree (lower("nome"));