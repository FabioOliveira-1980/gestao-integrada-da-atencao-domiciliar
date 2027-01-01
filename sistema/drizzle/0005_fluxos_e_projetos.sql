CREATE TABLE "fluxos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"objetivo" text NOT NULL,
	"responsavel" text NOT NULL,
	"prazo" text NOT NULL,
	"setores" text NOT NULL,
	"criterios" text NOT NULL,
	"documentos" text NOT NULL,
	"indicadores" text NOT NULL,
	"situacao" text NOT NULL,
	"aprovado_por" text NOT NULL,
	"aprovado_em" date,
	"revisar_em" date,
	"etapas" jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"autor_nome" text NOT NULL,
	"alterado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projetos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area" text NOT NULL,
	"nome" text NOT NULL,
	"situacao" text NOT NULL,
	"responsavel" text NOT NULL,
	"inicio" date,
	"fim" date,
	"justificativa" text NOT NULL,
	"objetivo_geral" text NOT NULL,
	"objetivos_especificos" text NOT NULL,
	"publico_alvo" text NOT NULL,
	"metodologia" text NOT NULL,
	"recursos" text NOT NULL,
	"indicadores" text NOT NULL,
	"etapas" jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"autor_nome" text NOT NULL,
	"alterado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "indicadores" ADD COLUMN "area" text DEFAULT 'Geral' NOT NULL;--> statement-breakpoint
CREATE INDEX "projetos_area_idx" ON "projetos" USING btree ("area");--> statement-breakpoint
UPDATE "indicadores" SET "area" = 'Cuidados paliativos' WHERE lower("nome") = 'pacientes em cuidados paliativos';
