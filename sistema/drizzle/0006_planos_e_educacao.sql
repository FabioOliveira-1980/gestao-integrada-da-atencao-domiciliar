CREATE TABLE "capacitacao_avaliacoes" (
	"capacitacao_id" uuid PRIMARY KEY NOT NULL,
	"otimo" integer NOT NULL,
	"bom" integer NOT NULL,
	"regular" integer NOT NULL,
	"ruim" integer NOT NULL,
	"funcionou" text,
	"melhorar" text,
	"aplicacao" text,
	"autor_nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planos_acao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid,
	"nome" text NOT NULL,
	"objetivo" text NOT NULL,
	"meta" text NOT NULL,
	"responsavel" text NOT NULL,
	"situacao" text NOT NULL,
	"acoes" jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"autor_nome" text NOT NULL,
	"alterado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "capacitacao_participantes" ADD COLUMN "presente" boolean;--> statement-breakpoint
ALTER TABLE "capacitacoes" ADD COLUMN "externos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "reunioes" ADD COLUMN "encaminhamentos" text;--> statement-breakpoint
ALTER TABLE "capacitacao_avaliacoes" ADD CONSTRAINT "capacitacao_avaliacoes_capacitacao_id_capacitacoes_id_fk" FOREIGN KEY ("capacitacao_id") REFERENCES "public"."capacitacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planos_acao" ADD CONSTRAINT "planos_acao_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "planos_acao_projeto_idx" ON "planos_acao" USING btree ("projeto_id");--> statement-breakpoint
-- Até aqui, a regra da tela era deixar marcado só quem compareceu às capacitações realizadas.
UPDATE "capacitacao_participantes" SET "presente" = true WHERE "capacitacao_id" IN (SELECT "id" FROM "capacitacoes" WHERE "situacao" = 'Realizada');
